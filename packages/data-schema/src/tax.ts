import { z } from 'zod';
import { Bilingual, Cents, HttpsUrl, IsoDate, Jurisdiction, NonNegativeCents, Rate, Slug, Text } from './common.ts';

const SourceId = Slug;

const Value = z.union([
  z.strictObject({ cents: Cents }),
  z.strictObject({ rate: Rate }),
  z.strictObject({ count: z.int() }),
  z.strictObject({ date: IsoDate }),
]);

/** One sourced number, such as a credit amount or a contribution maximum. */
const Parameter = z.strictObject({ id: Slug, label: Bilingual, value: Value, source: SourceId });

export const TaxYear = z
  .strictObject({
    year: z.int().min(2015).max(2100),
    jurisdiction: Jurisdiction,
    status: z.enum(['final', 'provisional']),
    /** What is still missing, when the year's official forms are not published yet. */
    provisionalReason: Bilingual.nullable(),
    sources: z
      .array(z.strictObject({ id: SourceId, url: HttpsUrl, checkedOn: IsoDate, supports: Text }))
      .min(1, 'every tax file needs at least one official source'),
    brackets: z.array(z.strictObject({ fromCents: NonNegativeCents, rate: Rate, source: SourceId })).min(1),
    credits: z.array(Parameter),
    contributions: z.array(Parameter),
    other: z.array(Parameter),
  })
  .superRefine((t, ctx) => {
    const fail = (path: (string | number)[], message: string): void => {
      ctx.addIssue({ code: 'custom', path, message });
    };
    const ids = new Set(t.sources.map((s) => s.id));
    if (ids.size !== t.sources.length) fail(['sources'], 'two sources share an id');

    t.brackets.forEach((b, i) => {
      const previous = t.brackets[i - 1];
      if (i === 0 && b.fromCents !== 0) fail(['brackets', 0], 'the first bracket must start at 0');
      if (previous && b.fromCents <= previous.fromCents) fail(['brackets', i], 'brackets must be in increasing order');
      if (!ids.has(b.source)) fail(['brackets', i, 'source'], `no source has the id "${b.source}"`);
    });

    const seen = new Set<string>();
    for (const group of ['credits', 'contributions', 'other'] as const) {
      t[group].forEach((p, i) => {
        if (!ids.has(p.source)) fail([group, i, 'source'], `no source has the id "${p.source}"`);
        if (seen.has(p.id)) fail([group, i, 'id'], `"${p.id}" appears twice`);
        seen.add(p.id);
      });
    }
    if ((t.status === 'provisional') !== (t.provisionalReason !== null)) {
      fail(['provisionalReason'], 'give a reason for a provisional file, and only for a provisional file');
    }
  });
export type TaxYear = z.infer<typeof TaxYear>;
