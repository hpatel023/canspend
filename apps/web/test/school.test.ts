import { expect, test } from 'vitest';
import { type Award, EMPTY, readSaved } from '../lib/saved.ts';
import { awardDates, awardsWon, daysLeft, schoolCost, sortAwards } from '../lib/school.ts';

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

const award = (id: string, more: Partial<Award> = {}): Award => ({ id, name: id, kind: 'award', due: '', cents: 100_000, status: 'to-do', papers: '', asksFee: false, ...more });
test('awards still to send come first, soonest at the top, and undated ones after them', () => {
  const all = [award('sent', { status: 'sent', due: '2027-01-02' }), award('undated'), award('march', { due: '2027-03-01' }), award('january', { due: '2027-01-15' })];
  expect(sortAwards(all).map((a) => a.id)).toEqual(['january', 'march', 'undated', 'sent']);
});
test('days left cross a clock change, and stop once an award is sent', () => {
  expect(daysLeft(award('a', { due: '2027-04-01' }), '2027-03-01')).toBe(31);
  expect(daysLeft(award('a', { due: '2027-02-28' }), '2027-03-01')).toBe(-1);
  expect(daysLeft(award('a', { due: '2027-04-01', status: 'sent' }), '2027-03-01')).toBeNull();
});
test('only open deadlines reach the list of dates', () => {
  const all = [award('past', { due: '2027-01-01' }), award('today', { due: '2027-03-01' }), award('sent', { due: '2027-04-01', status: 'sent' }), award('undated')];
  expect(awardDates(all, '2027-03-01').map((e) => e.id)).toEqual(['school-today']);
});
test('only an award that was won counts as money', () => {
  expect(awardsWon([award('a'), award('b', { status: 'sent' }), award('c', { status: 'won' }), award('d', { status: 'won', kind: 'admission' })])).toBe(100_000);
});
