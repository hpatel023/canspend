import type { Program } from '@charles/data-schema';
import { describe, expect, test } from 'vitest';
import { changes, monthsAfter } from '../lib/changes.ts';
import { buildDay } from '../lib/programs.ts';
import { programs } from './data.ts';

const [base] = programs;
if (!base) throw new Error('No programs');
const make = (id: string, change: Partial<Program>): Program => ({ ...base, id, type: 'benefit', amountsUntil: undefined, effectiveFrom: null, effectiveTo: null, verifiedOn: '2026-12-30', ...change });

describe('dates a number of months away', () => {
  test('keeps the day, and moves to the last day of a shorter month', () => {
    expect(monthsAfter('2026-12-31', 12)).toBe('2027-12-31');
    expect(monthsAfter('2026-12-31', 2)).toBe('2027-02-28');
    expect(monthsAfter('2027-01-15', -3)).toBe('2026-10-15');
    expect(monthsAfter('2027-03-31', -1)).toBe('2027-02-28');
  });
});

describe('what changed and what changes next', () => {
  const list = [
    make('a', { amountsUntil: '2026-12-31' }),
    make('b', { amountsUntil: '2027-06-30' }),
    make('c', { amountsUntil: '2027-06-30', verifiedOn: '2026-12-31' }),
    make('d', { amountsUntil: '2029-01-01' }),
    make('e', { effectiveFrom: '2027-01-03' }),
    make('f', { effectiveFrom: '2020-01-01', effectiveTo: '2027-03-31' }),
    make('g', { effectiveTo: '2031-01-01' }),
  ];
  test('an amount is due for a check only after its last known day', () => {
    expect(changes(list, '2026-12-31').overdue).toEqual([]);
    expect(changes(list, '2027-01-01').overdue.map((x) => [x.date, x.programs.map((p) => p.id)])).toEqual([['2026-12-31', ['a']]]);
  });
  test('a credit for a tax year is not due when that year ends, since its return is filed after', () => {
    expect(changes([make('t', { type: 'non-refundable-credit', amountsUntil: '2026-12-31' })], '2027-01-01').overdue).toEqual([]);
  });
  test('the next changes are grouped by day, soonest first, within a year', () => {
    expect(changes(list, '2027-01-01').next.map((x) => [x.date, x.programs.map((p) => p.id)])).toEqual([['2027-06-30', ['b', 'c']]]);
  });
  test('programs starting soon and ending within two years are listed; old starts and far ends are not', () => {
    const out = changes(list, '2027-01-01');
    expect(out.starting.flatMap((x) => x.programs.map((p) => p.id))).toEqual(['e']);
    expect(out.ending.flatMap((x) => x.programs.map((p) => p.id))).toEqual(['f']);
  });
  test('the newest check comes first', () => {
    expect(changes(list, '2027-01-01').checks.map((x) => [x.date, x.programs.length])).toEqual([['2026-12-31', 1], ['2026-12-30', 6]]);
  });
  test('every verified record has a check date, so the real list counts them all', () => {
    expect(changes(programs, '2027-01-01').checks.reduce((n, x) => n + x.programs.length, 0)).toBe(programs.length);
  });
});

describe('the day pages are built', () => {
  test('stays on the Canadian date in the evening, when universal time is already tomorrow', () => {
    expect(buildDay(new Date('2027-01-01T01:30:00Z'))).toBe('2026-12-31');
    expect(buildDay(new Date('2027-01-01T05:00:00Z'))).toBe('2027-01-01');
  });
});
