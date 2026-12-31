import type { CalendarEvent } from './calendar.ts';
import type { Award, SchoolChoice } from './saved.ts';

/** The whole program's cost, and what is left after grants, savings and work. What is left could become debt. */
export function schoolCost(c: SchoolChoice): { fullCents: number; leftCents: number } {
  const year = c.tuitionCents + c.housingCents + c.foodCents + c.booksCents + c.travelCents;
  return { fullCents: year * c.years, leftCents: Math.max(0, year - c.grantsCents - c.earnedCents) * c.years };
}

/** Open deadlines first, soonest at the top; then those with no date; then what is already sent or decided. */
export function sortAwards(all: readonly Award[]): Award[] {
  const place = (a: Award): string => `${a.status === 'to-do' ? '0' : '1'}${a.due === '' ? '9999' : a.due}`;
  return [...all].sort((a, b) => place(a).localeCompare(place(b)));
}
/** Days until a deadline that still needs work. Negative when it has passed, null when there is nothing to do. */
export function daysLeft(a: Award, today: string): number | null {
  if (a.status !== 'to-do' || a.due === '') return null;
  return Math.round((Date.parse(a.due) - Date.parse(today)) / 86_400_000);
}
/** Deadlines still ahead, for the list of dates and the calendar file. The name is the student's own. */
export const awardDates = (all: readonly Award[], today: string): CalendarEvent[] =>
  all.filter((a) => a.name !== '' && (daysLeft(a, today) ?? -1) >= 0).map((a) => ({ id: `school-${a.id}`, date: a.due, title: a.name }));
/** Only awards that were won count as money. */
export const awardsWon = (all: readonly Award[]): number => all.reduce((n, a) => n + (a.kind === 'award' && a.status === 'won' ? a.cents : 0), 0);
