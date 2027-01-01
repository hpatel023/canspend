import { readFileSync } from 'node:fs';
import type { TaxYear } from '@charles/data-schema';
import { Table } from '@charles/tax-engine';
import { describe, expect, test } from 'vitest';
import { type SavingInput, rrspOrTfsa } from '../lib/saving-choice.ts';
import { ONTARIO } from '../lib/try-pay.ts';
import { tables } from './data.ts';

const now = tables['2027'];
if (!now?.ontario) throw new Error('No 2027 tables');
const { federal, ontario } = now;
const base: SavingInput = { payCents: 90_000_00, saveCents: 5_000_00, years: 20, growth: '0.03', laterCents: 40_000_00 };
const run = (change: Partial<SavingInput> = {}, place = ONTARIO) => rrspOrTfsa({ ...base, ...change }, 2027, federal, ontario, place);

describe('RRSP or TFSA', () => {
  test('the tax saved is the difference the deduction makes to the yearly tax', () => {
    // At this pay the whole contribution sits in one bracket: 20.5% federal and 9.15% Ontario.
    expect(run({ payCents: 80_000_00 }).savedNowCents).toBe(Math.round(5_000_00 * 0.2965));
    // A little lower, it also crosses the step where the Ontario Health Premium goes from $600 to $750.
    expect(run({ payCents: 75_000_00 }).savedNowCents).toBe(Math.round(5_000_00 * 0.2965) + 150_00);
  });
  test('the parts add up', () => {
    const c = run();
    expect(c.rrspSpentCents).toBe(c.tfsaCents - c.taxLaterCents);
    expect(c.rrspCents).toBeGreaterThan(c.rrspSpentCents);
    expect(c.tfsaCents).toBeGreaterThan(5_000_00);
  });
  test('a higher rate now favours the RRSP, and a higher rate later favours the TFSA', () => {
    const high = run({ payCents: 150_000_00, laterCents: 25_000_00 });
    expect(Number(high.rateNow)).toBeGreaterThan(Number(high.rateLater));
    expect(high.rrspCents).toBeGreaterThan(high.tfsaCents);
    const low = run({ payCents: 25_000_00, laterCents: 110_000_00 });
    expect(Number(low.rateNow)).toBeLessThan(Number(low.rateLater));
    expect(low.rrspCents).toBeLessThan(low.tfsaCents);
  });
  test('with no growth, only the two tax amounts separate the choices', () => {
    const c = run({ growth: '0' });
    expect(c.tfsaCents).toBe(5_000_00);
    expect(c.rrspCents - c.tfsaCents).toBe(c.savedNowCents - c.taxLaterCents);
  });
  test('uses the tax of the chosen province', () => {
    const bc = new Table(JSON.parse(readFileSync(new URL('../../../data/tax/2027/bc.json', import.meta.url), 'utf8')) as TaxYear);
    expect(run({ payCents: 75_000_00 }, { id: 'bc', table: bc }).savedNowCents).toBe(Math.round(5_000_00 * (0.205 + 0.077)));
  });
  test('refuses savings above the pay and lengths that make no sense', () => {
    expect(() => run({ saveCents: 100_000_00 })).toThrow(RangeError);
    expect(() => run({ years: 0 })).toThrow(RangeError);
    expect(() => run({ years: 61 })).toThrow(RangeError);
  });
});
