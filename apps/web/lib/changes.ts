import type { Program } from '@charles/data-schema';
import { amountsOutdated } from '@charles/eligibility';

/** Programs that share one date, such as the day their amounts stop being known. */
export interface Dated { date: string; programs: Program[] }

const group = (programs: readonly Program[], pick: (p: Program) => string | null | undefined, keep: (date: string) => boolean): Dated[] => {
  const found = new Map<string, Program[]>();
  for (const p of programs) {
    const date = pick(p);
    if (date && keep(date)) found.set(date, [...(found.get(date) ?? []), p]);
  }
  return [...found].map(([date, list]) => ({ date, programs: list.sort((x, y) => x.id.localeCompare(y.id)) })).sort((x, y) => x.date.localeCompare(y.date));
};

/** The same day a number of months later, as YYYY-MM-DD. A day past the end of the month moves to its last day. */
export function monthsAfter(date: string, months: number): string {
  const [y = 0, m = 1, d = 1] = date.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return `${String(first.getUTCFullYear())}-${String(first.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/**
 * What a visitor should know about how fresh the figures are, worked out from the records themselves.
 * Nothing here is written by hand, so the page cannot fall behind the data.
 */
export function changes(programs: readonly Program[], today: string) {
  const year = monthsAfter(today, 12);
  return {
    /**
     * Amounts that were only known up to a day that has passed. They are due for a new check.
     * A credit for a tax year is not among them: that year's return is filed after the year ends.
     */
    overdue: group(programs.filter((p) => amountsOutdated(p, today)), (p) => p.amountsUntil, () => true),
    /** Amounts known up to a day in the next 12 months: the next figures to change. */
    next: group(programs, (p) => p.amountsUntil, (date) => date >= today && date <= year),
    /** Programs that began in the last 3 months or begin later. */
    starting: group(programs, (p) => p.effectiveFrom, (date) => date >= monthsAfter(today, -3)),
    /** Programs with an end date in the next 2 years. */
    ending: group(programs, (p) => p.effectiveTo, (date) => date >= today && date <= monthsAfter(today, 24)),
    /** The days records were last checked against their official pages, newest first. */
    checks: group(programs, (p) => p.verifiedOn, () => true).reverse(),
  };
}
