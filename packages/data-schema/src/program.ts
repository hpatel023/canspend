import { z } from 'zod';
import { Bilingual, HttpsUrl, IsoDate, Jurisdiction, NonNegativeCents, Slug, Text } from './common.ts';
import { Formula, InputName, Rule, inputsUsed } from './rules.ts';

/** The parts of a record that a source can support. */
export const SUPPORTED_FIELDS = ['status', 'eligibility', 'amount', 'claim', 'deadline', 'lookback', 'interactions', 'definitions'] as const;

const Source = z.strictObject({
  url: HttpsUrl,
  checkedOn: IsoDate,
  /** The fact this page supports, in plain words. */
  supports: Text,
  fields: z.array(z.enum(SUPPORTED_FIELDS)).min(1),
});

const Period = z.enum(['once', 'week', 'month', 'quarter', 'year']);
/** How long payments last, when the program limits it. */
const Duration = Bilingual.optional();

const Amount = z.discriminatedUnion('kind', [
  // `highestCents` is the published maximum, shown before anyone answers a question.
  // `each` says what one highest amount is for when it is paid more than once, such as "for each child under 6".
  z
    .strictObject({ kind: z.literal('formula'), period: Period, duration: Duration, highestCents: NonNegativeCents.optional(), each: Bilingual.optional(), formula: Formula })
    .refine((a) => a.each === undefined || a.highestCents !== undefined, '"each" needs highestCents'),
  z
    .strictObject({
      kind: z.literal('range'),
      period: Period,
      duration: Duration,
      minCents: NonNegativeCents,
      maxCents: NonNegativeCents,
    })
    .refine((a) => a.minCents <= a.maxCents, 'minCents is larger than maxCents'),
  z.strictObject({ kind: z.literal('unknown'), reason: Bilingual }),
]);

const Claim = z.strictObject({
  steps: z.array(Bilingual).min(1),
  applyUrl: HttpsUrl,
  /** What triggers payment when no application is needed. */
  automaticTrigger: Bilingual.nullable(),
  forms: z.array(
    z.strictObject({
      number: Text,
      title: Bilingual,
      pageUrl: HttpsUrl.refine((u) => !new URL(u).pathname.toLowerCase().endsWith('.pdf'), "link to the form's page, not its PDF"),
      completedBy: z
        .array(z.strictObject({ who: z.enum(['applicant', 'partner', 'doctor', 'school', 'employer', 'landlord', 'other']), part: Bilingual }))
        .min(1),
    }),
  ),
  documents: z.array(z.strictObject({ item: Bilingual, whereToGet: Bilingual })),
  submitTo: Bilingual,
  phone: Text.nullable(),
  processingTime: Bilingual.nullable(),
  ifRefused: Bilingual,
  barriers: z.array(
    z.strictObject({ barrier: z.enum(['no-online-access', 'no-fixed-address', 'no-bank-account', 'no-standard-id']), alternative: Bilingual }),
  ),
});

export const Program = z
  .strictObject({
    id: Slug,
    name: Bilingual,
    formerNames: z.array(Bilingual),
    jurisdiction: Jurisdiction,
    agency: Bilingual,
    type: z.enum(['benefit', 'refundable-credit', 'non-refundable-credit', 'deduction', 'grant', 'rebate', 'registered-plan', 'loan']),
    status: z.enum(['active', 'upcoming', 'proposed', 'closed']),
    effectiveFrom: IsoDate.nullable(),
    effectiveTo: IsoDate.nullable(),
    eligibility: Rule,
    inputsNeeded: z.array(InputName),
    assessedOn: z.enum(['person', 'couple', 'family', 'child']),
    claimant: Bilingual,
    /** Only where the program's meaning differs from CRA's. */
    definitions: z.array(z.strictObject({ term: z.enum(['partner', 'family', 'income', 'dependant']), meaning: Bilingual })),
    amount: Amount,
    /** Last day the recorded amounts are known to apply. For a tax credit or deduction, the end of the last tax year they cover. Left out when they are not reset on a schedule. */
    amountsUntil: IsoDate.optional(),
    /** null when no income test applies. */
    incomeYearUsed: z.enum(['current', 'previous', 'two-years-before', 'benefit-year']).nullable(),
    delivery: z.enum(['automatic-after-filing', 'application']),
    claim: Claim.nullable(),
    /** null means the official source sets no deadline. */
    deadline: Bilingual.nullable(),
    lookback: Bilingual.nullable(),
    excludes: z.array(Slug),
    reduces: z.array(Slug),
    unlocks: z.array(Slug),
    sources: z.array(Source).min(1, 'every record needs at least one official source'),
    verifiedOn: IsoDate.nullable(),
    reviewStatus: z.enum(['draft', 'unverified', 'verified', 'published']),
  })
  .superRefine((p, ctx) => {
    const fail = (path: string, message: string): void => {
      ctx.addIssue({ code: 'custom', path: [path], message });
    };

    const asked = new Set(p.inputsNeeded);
    const used = new Set([...inputsUsed(p.eligibility), ...inputsUsed(p.amount)]);
    for (const name of used) if (!asked.has(name)) fail('inputsNeeded', `"${name}" is used in a rule but not listed`);
    for (const name of asked) if (!used.has(name)) fail('inputsNeeded', `"${name}" is listed but no rule uses it`);

    if (p.effectiveFrom && p.effectiveTo && p.effectiveFrom > p.effectiveTo) fail('effectiveTo', 'ends before it starts');
    if (p.status === 'upcoming' && !p.effectiveFrom) fail('effectiveFrom', 'an upcoming program needs a start date');
    if (p.status === 'closed' && !p.effectiveTo) fail('effectiveTo', 'a closed program needs an end date');
    if (p.status === 'active' && !p.claim) fail('claim', 'an active program needs a full claim record');
    if (p.claim && p.delivery === 'automatic-after-filing' && !p.claim.automaticTrigger) {
      fail('claim', 'an automatic program must say what triggers it');
    }

    const checked = p.reviewStatus === 'verified' || p.reviewStatus === 'published';
    if (checked && !p.verifiedOn) fail('verifiedOn', `a ${p.reviewStatus} record needs the date it was verified`);
    if (p.reviewStatus === 'published') {
      if (p.status === 'proposed') fail('status', 'a proposed program cannot be published');
      const supported = new Set(p.sources.flatMap((s) => s.fields));
      const required: (typeof SUPPORTED_FIELDS)[number][] = ['status', 'eligibility'];
      if (p.amount.kind !== 'unknown') required.push('amount');
      if (p.claim) required.push('claim');
      if (p.deadline) required.push('deadline');
      if (p.lookback) required.push('lookback');
      if (p.definitions.length > 0) required.push('definitions');
      if (p.excludes.length + p.reduces.length + p.unlocks.length > 0) required.push('interactions');
      for (const field of required) if (!supported.has(field)) fail('sources', `no source supports "${field}"`);
    }
  });
export type Program = z.infer<typeof Program>;
