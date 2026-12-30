import type { Program } from '@charles/data-schema';
import { type AdultProfile, type Answers, type ChildProfile, type Profile, type Tables, TOPICS, assessHousehold, situationOn } from '@charles/eligibility';
import type { IncomeKind, Province } from '@charles/tax-engine';
import { kept } from './results.ts';

/** A change to try. Amounts are for a full year. `who` is the adult it happens to. */
export type Change =
  | { kind: 'pay'; who: number; cents: number }
  | { kind: 'second-job'; who: number; cents: number }
  | { kind: 'job-loss' | 'leave'; who: number; payCents: number; eiCents: number }
  | { kind: 'retire'; who: number; cppCents: number; oasCents: number; pensionCents: number }
  | { kind: 'rrsp'; who: number; cents: number }
  | { kind: 'baby' }
  | { kind: 'separate'; childrenWith: number }
  | { kind: 'move-in'; birthDate: string; payCents: number }
  | { kind: 'province'; province: Province };

type Income = NonNullable<AdultProfile['income']>;

const withIncome = (p: Profile, who: number, change: (i: Income) => Income): Profile => ({
  ...p,
  adults: p.adults.map((a, i) => (i === who ? { ...a, income: change(a.income ?? {}) } : a)) as Profile['adults'],
});
const only = (p: Profile, adult: AdultProfile, relationship: Profile['relationship'], children: ChildProfile[]): Profile => ({ ...p, relationship, adults: [adult], children });

/** The work stops: what was earned before it stopped, and what replaces it. */
function stopWork(i: Income, province: Province, payCents: number, instead: Partial<Record<IncomeKind, number>>): Income {
  const jobs = payCents > 0 ? [{ province: i.jobs?.[0]?.province ?? province, pay: payCents }] : [];
  const income = { ...i.income };
  for (const [kind, cents] of Object.entries(instead) as [IncomeKind, number][]) if (cents > 0) income[kind] = (income[kind] ?? 0) + cents;
  return { ...i, jobs, income };
}

/**
 * The homes to compare. Separating and moving in together have two homes on one side, so the totals cover the same people.
 * Benefits follow last year's income, so earlier figures are removed: this shows the effect once a full year has passed.
 */
export function homes(profile: Profile, change: Change, today: string): { before: Profile[]; after: Profile[] } {
  const now: Profile = { ...profile, adults: profile.adults.map((a) => ({ ...a, assessed: {} })) as Profile['adults'] };
  const one = (after: Profile): { before: Profile[]; after: Profile[] } => ({ before: [now], after: [after] });
  switch (change.kind) {
    case 'pay':
      return one(withIncome(now, change.who, (i) => {
        const [first, ...rest] = i.jobs ?? [];
        return first ? { ...i, jobs: [{ ...first, pay: Math.max(0, first.pay + change.cents) }, ...rest] } : { ...i, selfEmployment: Math.max(0, (i.selfEmployment ?? 0) + change.cents) };
      }));
    case 'second-job':
      return one(withIncome(now, change.who, (i) => ({ ...i, jobs: [...(i.jobs ?? []), { province: now.province, pay: change.cents }] })));
    case 'job-loss':
      return one(withIncome(now, change.who, (i) => stopWork(i, now.province, change.payCents, { eiRegular: change.eiCents })));
    case 'leave':
      return one(withIncome(now, change.who, (i) => stopWork(i, now.province, change.payCents, { eiSpecial: change.eiCents })));
    case 'retire':
      return one(withIncome(now, change.who, (i) => ({ ...stopWork(i, now.province, 0, { cppBenefits: change.cppCents, oas: change.oasCents, pension: change.pensionCents }), selfEmployment: 0 })));
    case 'rrsp':
      return one(withIncome(now, change.who, (i) => ({ ...i, deductions: { ...i.deductions, rrsp: (i.deductions?.rrsp ?? 0) + change.cents } })));
    case 'baby':
      return one({ ...now, children: [...now.children, { id: 'new', birthDate: today, custody: 'full', answers: { 'child.hasDisabilityTaxCredit': false, 'child.receivesSpecialAllowance': false } }] });
    case 'province':
      return one({ ...now, province: change.province, adults: now.adults.map((a) => (a.income?.jobs ? { ...a, income: { ...a.income, jobs: a.income.jobs.map((j) => ({ ...j, province: change.province })) } } : a)) as Profile['adults'] });
    case 'separate': {
      const [first, second] = now.adults;
      if (!second) return one(now);
      return { before: [now], after: [first, second].map((a, i) => only(now, a, 'separated', i === change.childrenWith ? now.children : [])) };
    }
    case 'move-in': {
      const [first] = now.adults;
      const partner: AdultProfile = { ...first, birthDate: change.birthDate, income: { jobs: change.payCents > 0 ? [{ province: now.province, pay: change.payCents }] : [] }, topics: NO_TOPICS, answers: pick(first.answers ?? {}) };
      return { before: [now, only(now, partner, 'single', [])], after: [{ ...now, relationship: 'couple', adults: [first, partner] }] };
    }
  }
}

/** A new partner is assumed to have the same status here and no special situation. The page says so. */
const NO_TOPICS = Object.fromEntries(Object.keys(TOPICS).filter((id) => id !== 'core').map((id) => [id, false]));
const pick = (answers: Answers): Answers =>
  Object.fromEntries(Object.entries(answers).filter(([k]) => ['person.residency', 'person.immigrationStatus', 'person.filedLatestReturn'].includes(k)));

export interface Outcome {
  keepCents: number;
  benefitCents: number;
  /** False when a province's tax is left out. */
  complete: boolean;
}
/** Tax and benefits for these homes together, over a year. Only repeating federal benefits with an exact amount count. */
export function outcome(list: readonly Profile[], programs: readonly Program[], today: string, tables: Tables): Outcome {
  const total: Outcome = { keepCents: 0, benefitCents: 0, complete: true };
  for (const profile of list) {
    const s = situationOn(profile, today, tables);
    if (s.tax) {
      const k = kept(s.tax, null);
      total.keepCents += k.keep;
      total.complete &&= k.complete;
    }
    for (const a of assessHousehold(programs, s)) {
      // Payments entered as income are already in what is kept.
      if (a.outcome === 'likely' && !a.inIncome && a.program.type === 'benefit' && a.value.kind === 'exact' && a.value.period !== 'once') total.benefitCents += a.yearly?.minCents ?? 0;
    }
  }
  return total;
}
