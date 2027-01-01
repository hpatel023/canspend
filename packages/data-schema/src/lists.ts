import { z } from 'zod';
import { Bilingual, HttpsUrl, IsoDate, Jurisdiction, NonNegativeCents, Rate, Slug, Text } from './common.ts';

export const Excluded = z.array(
  z.strictObject({ id: Slug, name: Text, jurisdiction: Jurisdiction, reason: Text, url: HttpsUrl, checkedOn: IsoDate }),
);
export type Excluded = z.infer<typeof Excluded>;

/** Official pages that list programs. The weekly reading looks on them for programs the catalogue does not have. */
export const Discovery = z.array(z.strictObject({ url: HttpsUrl, jurisdiction: Jurisdiction, covers: Text }));

/** Cancellation pages belong to the company, so they are not limited to government sites. */
export const Merchants = z.array(z.strictObject({ id: Slug, name: Text, /** Lower-case words found in the name of a charge. */ match: z.array(Text.lowercase()).min(1), cancelUrl: HttpsUrl, checkedOn: IsoDate }));

/** Filing deadlines and payment dates. Every date comes from the linked page, or is marked as not confirmed. */
export const KeyDates = z.array(
  z
    .strictObject({
      id: Slug,
      kind: z.enum(['deadline', 'payment']),
      name: Bilingual,
      dates: z.array(IsoDate).min(1).refine((d) => d.every((x, i) => i === 0 || x > (d[i - 1] ?? '')), 'dates must be in order, without repeats'),
      /** False when the official page has not posted this year's date and the usual one is shown. */
      confirmed: z.boolean(),
      note: Bilingual.nullable(),
      /** "program" shows it only to people who are likely eligible for, or receive, one of `programs`. */
      who: z.enum(['everyone', 'self-employed', 'program']),
      /** null means all of Canada. */
      provinces: z.array(Jurisdiction).min(1).nullable(),
      programs: z.array(Slug),
      url: z.strictObject({ en: HttpsUrl, fr: HttpsUrl }),
      checkedOn: IsoDate,
    })
    .refine((d) => d.confirmed || d.note !== null, 'an unconfirmed date needs a note')
    .refine((d) => (d.who === 'program') === d.programs.length > 0, 'list programs only when "who" is "program"'),
);
export type KeyDate = z.infer<typeof KeyDates>[number];
export type Merchant = z.infer<typeof Merchants>[number];

const Sources = z.array(z.strictObject({ url: z.strictObject({ en: HttpsUrl, fr: HttpsUrl }), checkedOn: IsoDate, title: Bilingual })).min(1);
const Premiums = z.array(z.strictObject({ upTo: Rate, rate: Rate })).min(1).refine((list) => list.every((x, i) => i === 0 || Number(x.upTo) > Number(list[i - 1]?.upTo)), 'premiums must go up by loan size');
const Age = z.int().min(50).max(80);
const PensionStart = z.strictObject({ firstAge: Age, fullAge: Age, lastAge: Age, lessPerMonth: Rate, morePerMonth: Rate }).refine((p) => p.firstAge <= p.fullAge && p.fullAge <= p.lastAge, 'ages must be in order');

/** Official rules behind the planning calculators. Each group lists the pages its numbers come from. */
export const Planning = z.strictObject({
  mortgage: z.strictObject({
    /** The most of a household's income that housing, and all debts together, may take. */
    housingShare: Rate,
    debtShare: Rate,
    condoShare: Rate,
    /** The stress test: the contract rate plus `testAdd`, or `testFloor` if that is higher. */
    testAdd: Rate,
    testFloor: Rate,
    down: z.strictObject({ firstRate: Rate, firstLimitCents: NonNegativeCents, nextRate: Rate, fullRate: Rate }),
    insuredPriceBelowCents: NonNegativeCents,
    insuredYears: z.int().min(1),
    /** For first-time buyers and newly built homes. */
    insuredYearsLonger: z.int().min(1),
    premiums: Premiums,
    premiumsLonger: Premiums,
    sources: Sources,
  }),
  pension: z.strictObject({ cpp: PensionStart, oas: PensionStart, sources: Sources }),
  savings: z.strictObject({ sources: Sources }),
});
export type Planning = z.infer<typeof Planning>;
