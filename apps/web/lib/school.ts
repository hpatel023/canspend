import type { SchoolChoice } from './saved.ts';

/** The whole program's cost, and what is left after grants, savings and work. What is left could become debt. */
export function schoolCost(c: SchoolChoice): { fullCents: number; leftCents: number } {
  const year = c.tuitionCents + c.housingCents + c.foodCents + c.booksCents + c.travelCents;
  return { fullCents: year * c.years, leftCents: Math.max(0, year - c.grantsCents - c.earnedCents) * c.years };
}
