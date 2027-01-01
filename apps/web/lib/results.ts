import { type Frequency, FREQUENCIES } from '@charles/budget';
import { type Claim, type HouseholdAssessment, type Tables, rank } from '@charles/eligibility';
import { type HouseholdResult, type PayResult, calculatePay } from '@charles/tax-engine';
import type { ClaimStatus, Person } from './saved.ts';

/** A paycheque for work in any province or territory; for Quebec, the federal part only. Null where that year's numbers are not recorded. */
export function paycheque(job: Person['pays'][number], yearlyPension: number, tables: Tables, date: string): PayResult | null {
  const table = tables[date.slice(0, 4)];
  // Quebec reads no provincial numbers, so any table of the year will do.
  const provincial = job.province === 'on' || job.province === 'qc' ? table?.ontario : table?.others?.[job.province];
  if (!table || !provincial || job.cents === 0) return null;
  const periodsPerYear = FREQUENCIES[job.every];
  return calculatePay({ province: job.province, periodsPerYear, pay: job.cents, retirementSavings: Math.round(yearlyPension / periodsPerYear) }, table.federal, provincial);
}

/**
 * What the paycheques of the chosen adults bring in a year, after everything the employers take off.
 * Null when a job's paycheque cannot be worked out, or when some income does not come from a job: then pay alone does not show what arrives each month.
 */
export function fromPaycheques(people: readonly Person[], result: HouseholdResult, adult: number | null, tables: Tables, date: string): number | null {
  let total = 0;
  for (const [i, person] of people.entries()) {
    if (i >= result.adults.length || (adult !== null && i !== adult)) continue;
    const jobs = person.pays.filter((j) => j.cents > 0);
    if (person.selfEmploymentCents !== 0 || person.others.some((o) => o.cents !== 0)) return null;
    for (const job of jobs) {
      const pay = paycheque(job, job.id === person.pays[0]?.id ? person.retirementPlanCents : 0, tables, date);
      if (pay?.takeHome == null) return null;
      total += pay.takeHome * FREQUENCIES[job.every];
    }
  }
  return total > 0 ? total : null;
}

/** Money kept in a year: income less tax, CPP and EI. Provincial tax is left out when it is not known. */
export function kept(result: HouseholdResult, adult: number | null): { gross: number; keep: number; complete: boolean } {
  const list = adult === null ? result.adults : result.adults.filter((_, i) => i === adult);
  const add = (of: (a: HouseholdResult['adults'][number]) => number): number => list.reduce((t, a) => t + of(a), 0);
  const gross = add((a) => a.totalIncome);
  const keep = gross - add((a) => a.federalTax + (a.provincialTax ?? 0) + a.cppAndEi + a.benefitRepayment - a.refundableCredits);
  return { gross, keep, complete: list.every((a) => a.provincialTax !== null) };
}

/** Where a year's income goes, for one bar. Null when the bar would not add up: no provincial tax yet, or a benefit to repay. */
export function payParts(result: HouseholdResult, adult: number | null): { keep: number; federal: number; provincial: number; cpp: number } | null {
  const list = adult === null ? result.adults : result.adults.filter((_, i) => i === adult);
  const add = (of: (a: HouseholdResult['adults'][number]) => number): number => list.reduce((t, a) => t + of(a), 0);
  const { keep, complete } = kept(result, adult);
  if (!complete || add((a) => a.benefitRepayment) !== 0) return null;
  // Credits paid as cash are part of what is kept, so the bar covers income and credits together.
  return { keep, federal: add((a) => a.federalTax), provincial: add((a) => a.provincialTax ?? 0), cpp: add((a) => a.cppAndEi) };
}

/** What one adult's money looks like in a budget. Tax that no employer takes is a cost of its own, so nothing is counted twice. */
export function budgetMoney(person: Person, result: HouseholdResult['adults'][number], tables: Tables, date: string): { jobs: { cents: number; every: Frequency }[]; otherYearly: number; taxYearly: number } {
  let taken = 0;
  const jobs = person.pays.filter((j) => j.cents > 0).map((job) => {
    const pension = job.id === person.pays[0]?.id ? person.retirementPlanCents : 0;
    const each = Math.round(pension / FREQUENCIES[job.every]);
    const pay = paycheque(job, pension, tables, date);
    // Without a full paycheque figure, the job counts before tax and its tax is part of what must be set aside.
    if (pay?.takeHome == null) return { cents: Math.max(0, job.cents - each), every: job.every };
    taken += (job.cents - each - pay.takeHome) * FREQUENCIES[job.every];
    return { cents: pay.takeHome, every: job.every };
  });
  const owed = result.federalTax + (result.provincialTax ?? 0) + result.cppAndEi + result.benefitRepayment;
  return { jobs, otherYearly: Math.max(0, person.selfEmploymentCents) + person.others.reduce((n, o) => n + o.cents, 0), taxYearly: Math.max(0, owed - taken) };
}

/** Income whose payer usually takes tax off first. We do not know how much, so a refund cannot be worked out. */
const TAXED_BY_PAYER = new Set(['oas', 'cppBenefits', 'cppDisability', 'pension', 'rrif', 'rrsp', 'eiRegular', 'eiSpecial', 'taxableScholarships']);
export const taxAlreadyTaken = (person: Person | undefined): boolean => person?.others.some((o) => o.cents > 0 && TAXED_BY_PAYER.has(o.kind)) ?? false;

export type Group = 'gateway' | 'claim' | 'tax' | 'claimed' | 'plan' | 'info' | 'receiving' | 'no' | 'hidden';
const PLANS = new Set(['registered-plan', 'loan']);
const TAX = new Set(['deduction', 'non-refundable-credit', 'refundable-credit']);

/** The claim plan's order: gateways, then claims by deadline and value, then the tax return, then the rest. */
export function groupOf(a: HouseholdAssessment): Group {
  if (a.claim === 'not-for-me') return 'hidden';
  if (a.claim === 'claimed') return 'claimed';
  if (a.claim === 'receiving') return 'receiving';
  if (a.outcome === 'not-eligible' || a.outcome === 'not-available') return 'no';
  if (a.outcome === 'needs-info') return 'info';
  if (a.receiving) return 'receiving';
  if (a.program.unlocks.length > 0) return 'gateway';
  if (PLANS.has(a.program.type)) return 'plan';
  return TAX.has(a.program.type) ? 'tax' : 'claim';
}

/** The claim plan in parts a person can take in one at a time. */
export const VIEWS = [
  { id: 'now', groups: ['gateway', 'claim'] },
  { id: 'tax', groups: ['tax'] },
  { id: 'check', groups: ['info'] },
  { id: 'have', groups: ['claimed', 'receiving'] },
  { id: 'plans', groups: ['plan'] },
  { id: 'no', groups: ['no', 'hidden'] },
] as const satisfies readonly { id: string; groups: readonly Group[] }[];
export type ViewId = (typeof VIEWS)[number]['id'];

/**
 * How many programs each part of the claim plan holds. One program is counted once in a part, however many people in the household it was checked for.
 * A program that is in another part for someone is left out of "Not now", so that part counts only programs nobody can use.
 */
export function viewCounts(all: readonly HouseholdAssessment[], group: (a: HouseholdAssessment) => Group = groupOf): Record<ViewId, number> {
  const ids = (view: (typeof VIEWS)[number]): Set<string> => new Set(all.filter((a) => (view.groups as readonly Group[]).includes(group(a))).map((a) => a.program.id));
  const live = new Set(VIEWS.filter((v) => v.id !== 'no').flatMap((v) => [...ids(v)]));
  return Object.fromEntries(VIEWS.map((v) => [v.id, v.id === 'no' ? [...ids(v)].filter((id) => !live.has(id)).length : ids(v).size])) as Record<ViewId, number>;
}

/** Best first. A deadline moves a claim up within its group; value decides the rest. */
export const inPlanOrder = (all: readonly HouseholdAssessment[]): HouseholdAssessment[] =>
  (rank(all) as HouseholdAssessment[]).map((a, i) => ({ a, i })).sort((x, y) => Number(y.a.program.deadline !== null) - Number(x.a.program.deadline !== null) || x.i - y.i).map(({ a }) => a);

/** Credits that come with nearly every return of the right age or income. They stay in the claim plan but are not worth a suggestion. */
export const ROUTINE: ReadonlySet<string> = new Set(['basic-personal-amount', 'ontario-basic-personal-amount', 'canada-employment-credit', 'ontario-tax-reduction', 'age-amount-credit', 'ontario-age-amount', 'top-up-tax-credit', 'bc-basic-personal-amount', 'bc-tax-reduction-credit', 'bc-age-amount']);

/** The claims most worth making now, best first. Each program comes up once before any comes up again for someone else. */
export function suggested(all: readonly HouseholdAssessment[], choices: HouseholdResult['choices'] | undefined, adults: number): HouseholdAssessment[] {
  const useful = inPlanOrder(all).filter((a) => {
    const by = CLAIMED_BY[a.program.id];
    return !ROUTINE.has(a.program.id) && (adults < 2 || by === undefined || choices === undefined || a.program.assessedOn !== 'person' || a.subject.adult === choices[by]);
  });
  const ordered = (['gateway', 'claim', 'tax'] as const).flatMap((g) => useful.filter((a) => groupOf(a) === g));
  // Money that must be paid back comes after money that does not.
  const claims = [...ordered.filter((a) => a.program.type !== 'loan'), ...ordered.filter((a) => a.program.type === 'loan')];
  const seen = new Set<string>();
  const first = claims.filter((a) => !seen.has(a.program.id) && seen.add(a.program.id));
  return [...first, ...claims.filter((a) => !first.includes(a))];
}

/** Large, widely received programs. Only an order for the first look: whether one fits still comes from its rules. */
export const FAMILIAR: readonly string[] = ['canada-child-benefit', 'old-age-security-pension', 'guaranteed-income-supplement', 'canada-workers-benefit', 'canada-groceries-essentials-benefit', 'canadian-dental-care-plan', 'cpp-retirement-pension', 'qpp-retirement-pension', 'ontario-child-benefit', 'quebec-family-allowance', 'ontario-sales-tax-credit', 'ontario-energy-and-property-tax-credit', 'canada-learning-bond', 'ontario-electricity-support-program', 'first-home-savings-account'];
/** The best-known programs that a few more answers would settle, each listed once. */
export function worthChecking(all: readonly HouseholdAssessment[]): HouseholdAssessment[] {
  return FAMILIAR.flatMap((id) => all.find((a) => a.program.id === id && a.outcome === 'needs-info') ?? []);
}

/** What a step in the tracker says about the claim itself. Undefined: it says nothing, so any earlier answer stays. */
export const claimFrom = (status: ClaimStatus): Claim | undefined =>
  status === 'received' ? 'receiving' : status === 'submitted' || status === 'waiting' || status === 'approved' ? 'claimed' : status === 'refused' ? 'not-receiving' : undefined;

/** The one adult who should claim each of these, from the combination with the least tax. */
const CLAIMED_BY: Record<string, 'childcareBy' | 'creditsBy' | 'medicalBy' | 'donationsBy' | undefined> = {
  'child-care-expense-deduction': 'childcareBy', 'ontario-child-care-tax-credit': 'childcareBy', 'canada-caregiver-credit': 'creditsBy', 'medical-expense-tax-credit': 'medicalBy', 'refundable-medical-expense-supplement': 'medicalBy', 'charitable-donation-credit': 'donationsBy',
};
/** Tax claims split between returns. A cost the couple shares goes on one return only. */
export function claimsFor(adult: number, claims: readonly HouseholdAssessment[], choices: HouseholdResult['choices'], adults: number): HouseholdAssessment[] {
  const seen = new Set<string>();
  return claims.filter((a) => {
    const by = adults === 2 ? CLAIMED_BY[a.program.id] : undefined;
    if (by === undefined) return a.subject.adult === adult;
    if (choices[by] !== adult || seen.has(a.program.id)) return false;
    seen.add(a.program.id);
    return true;
  });
}

export const periodsAYear = (every: Frequency): number => FREQUENCIES[every];

/** Yearly money from programs the household receives now, for the budget. Only exact, repeating amounts. */
export function receivedBenefits(all: readonly HouseholdAssessment[]): { id: string; key: string; yearly: number }[] {
  return all.flatMap((a) => (a.receiving && !a.inIncome && a.program.type === 'benefit' && a.value.kind === 'exact' && a.value.period !== 'once' && a.yearly ? [{ id: a.program.id, key: a.key, yearly: a.yearly.minCents }] : []));
}
