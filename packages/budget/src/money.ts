import { Exact } from '@charles/tax-engine';
import { addDays, addMonths } from './dates.ts';

export const FREQUENCIES = { weekly: 52, biweekly: 26, 'semi-monthly': 24, monthly: 12, quarterly: 4, yearly: 1 } as const;
export type Frequency = keyof typeof FREQUENCIES;

export const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);

export const yearly = (cents: number, every: Frequency): number => cents * FREQUENCIES[every];
/** A regular amount as a monthly one: 26 biweekly pays are not two a month. */
export const monthly = (cents: number, every: Frequency): number => Exact.of(yearly(cents, every)).over(Exact.of(12)).round();
export const perPeriod = (yearlyCents: number, every: Frequency): number => Exact.of(yearlyCents).over(Exact.of(FREQUENCIES[every])).round();

/** Splits whole cents by weight. The parts always add up to the total; odd cents go to the largest remainders. */
export function allocate(total: number, weights: readonly number[]): number[] {
  const all = sum(weights);
  if (weights.length === 0) return [];
  if (all <= 0) return allocate(total, weights.map(() => 1));
  const exact = weights.map((w) => Exact.of(total).times(Exact.of(w)).over(Exact.of(all)));
  const parts = exact.map((e) => e.floor());
  const order = exact.map((e, i) => ({ i, rest: e.minus(Exact.of(parts[i] ?? 0)) })).sort((a, b) => (a.rest.isMoreThan(b.rest) ? -1 : b.rest.isMoreThan(a.rest) ? 1 : a.i - b.i));
  let left = total - sum(parts);
  for (const { i } of order) {
    if (left === 0) break;
    parts[i] = (parts[i] ?? 0) + Math.sign(left);
    left -= Math.sign(left);
  }
  return parts;
}

/** Every date a regular amount falls on, from one date to another (both included). */
export function occurrences(start: string, every: Frequency, from: string, to: string): string[] {
  const dates: string[] = [];
  const day = Number(start.slice(8));
  const step = (k: number): string => {
    if (every === 'weekly') return addDays(start, 7 * k);
    if (every === 'biweekly') return addDays(start, 14 * k);
    if (every === 'monthly') return addMonths(start, k, day);
    if (every === 'quarterly') return addMonths(start, 3 * k, day);
    if (every === 'yearly') return addMonths(start, 12 * k, day);
    // Twice a month: the start day and the day 15 days on, such as the 1st and 16th.
    const first = addMonths(start, Math.floor(k / 2), day);
    return k % 2 === 0 ? first : addDays(first, 15);
  };
  for (let k = 0; k < 6000; k += 1) {
    const date = step(k);
    if (date > to) break;
    if (date >= from) dates.push(date);
  }
  return dates;
}
