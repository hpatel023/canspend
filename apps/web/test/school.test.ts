import { expect, test } from 'vitest';
import { EMPTY, readSaved } from '../lib/saved.ts';
import { schoolCost } from '../lib/school.ts';

const choice = { id: 'a', name: 'A', tuitionCents: 700_000, housingCents: 0, foodCents: 200_000, booksCents: 100_000, travelCents: 0, grantsCents: 300_000, earnedCents: 200_000, years: 4 };
test('possible debt is what grants, savings and work do not cover', () => {
  expect(schoolCost(choice)).toEqual({ fullCents: 4_000_000, leftCents: 2_000_000 });
  expect(schoolCost({ ...choice, grantsCents: 2_000_000 }).leftCents).toBe(0);
});
test('a copy from before the school planner still opens', () => {
  const old: Record<string, unknown> = { ...EMPTY };
  delete old.schoolYear;
  delete old.schools;
  expect(readSaved(JSON.stringify(old))).toMatchObject({ schools: [], schoolYear: { end: '', money: [] } });
});
