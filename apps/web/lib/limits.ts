import { yearly } from '@charles/budget';
import { Exact, type Table } from '@charles/tax-engine';
import type { Person } from './saved.ts';

/** Above this much a year, a pay amount is more often a yearly salary typed with a short pay period than a real paycheque. */
export const UNLIKELY_PAY = 50_000_000;
/** One job's pay over a year, and whether the visitor should be asked to confirm it. */
export const payCheck = (job: Person['pays'][number]): { yearly: number; unlikely: boolean } => {
  const cents = yearly(job.cents, job.every);
  return { yearly: cents, unlikely: cents > UNLIKELY_PAY };
};

export interface SavingsCheck {
  /** `carry`: more than one year's room, so it needs room carried from last year. `over`: more than the law allows in any one year. */
  fhsa: 'ok' | 'carry' | 'over';
  fhsaYear: number;
  fhsaMost: number;
  /** `rate`: more than the share of earned income that becomes new room. `limit`: more than the year's dollar limit. */
  rrsp: 'ok' | 'rate' | 'limit';
  rrspLimit: number;
  /** The share of earned income that becomes new room, such as "0.18". For display only. */
  rrspShare: string;
  /** More is deducted than the income entered. */
  overIncome: boolean;
}

/**
 * Compares what someone says they put into an FHSA, an RRSP and a workplace pension with the year's limits.
 * Earned income here is this year's pay and self-employment, because last year's is not asked for.
 */
export function savingsCheck(person: Pick<Person, 'pays' | 'selfEmploymentCents' | 'others' | 'retirementPlanCents' | 'rrspCents' | 'fhsaCents'>, federal: Table): SavingsCheck | null {
  if (!federal.has('fhsa-year-limit') || !federal.has('rrsp-limit')) return null;
  const fhsaYear = federal.cents('fhsa-year-limit');
  const fhsaMost = fhsaYear + federal.cents('fhsa-carry-limit');
  const rrspLimit = federal.cents('rrsp-limit');
  const earned = person.pays.reduce((n, j) => n + yearly(j.cents, j.every), 0) + Math.max(0, person.selfEmploymentCents);
  const income = earned + person.others.reduce((n, o) => n + o.cents, 0);
  const retirement = person.rrspCents + person.retirementPlanCents;
  const share = federal.rate('rrsp-earned-rate');
  const deducted = retirement + Math.min(person.fhsaCents, fhsaMost);
  return {
    fhsa: person.fhsaCents > fhsaMost ? 'over' : person.fhsaCents > fhsaYear ? 'carry' : 'ok', fhsaYear, fhsaMost,
    rrsp: retirement > rrspLimit ? 'limit' : retirement > 0 && retirement > Exact.of(earned).times(share).round() ? 'rate' : 'ok', rrspLimit, rrspShare: String(Number(share.n) / Number(share.d)),
    overIncome: deducted > 0 && deducted > income,
  };
}
