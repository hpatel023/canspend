import { Exact } from '@charles/tax-engine';

/** When a public pension can start and how the amount moves, from data/planning.json. */
export interface PensionRules {
  firstAge: number;
  fullAge: number;
  lastAge: number;
  lessPerMonth: string;
  morePerMonth: string;
}

/** The monthly pension for a start age, from the amount at the full age. Ages are in years. */
export function pensionAt(fullCents: number, startAge: number, r: PensionRules): number {
  if (!Number.isInteger(startAge) || startAge < r.firstAge || startAge > r.lastAge) throw new RangeError(`Choose an age from ${String(r.firstAge)} to ${String(r.lastAge)}`);
  const months = (startAge - r.fullAge) * 12;
  const change = Exact.rate(months < 0 ? r.lessPerMonth : r.morePerMonth).times(Exact.of(months));
  return Exact.of(fullCents).times(Exact.of(1).plus(change)).round();
}

/** Everything received by an age, in today's dollars: both pensions rise with prices, so raises are left out. */
export const pensionTotal = (monthlyCents: number, startAge: number, byAge: number): number => Math.max(0, byAge - startAge) * 12 * monthlyCents;

/** The age, in months, from which the later and larger pension has paid at least as much in total. Null if it never does. */
export function catchUpMonths(early: { age: number; cents: number }, late: { age: number; cents: number }): number | null {
  if (late.cents <= early.cents) return null;
  return Math.max(late.age * 12, Math.ceil((late.cents * late.age * 12 - early.cents * early.age * 12) / (late.cents - early.cents)));
}
