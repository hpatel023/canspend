import { describe, expect, test } from 'vitest';
import { TRY_MOST, payCurve, samplePay, tryInput } from '../lib/try-pay.ts';
import { tables } from './data.ts';

const dollars = (cents: number): number => Math.round(cents / 100);
const row = (year: number, gross: number): number[] => {
  const t = tables[String(year)];
  if (!t?.ontario) throw new Error(`No tables for ${String(year)}`);
  const s = samplePay(gross * 100, year, t.federal, t.ontario);
  expect(s.keep + s.federal + s.provincial + s.cpp).toBe(gross * 100);
  return [gross, dollars(s.keep), dollars(s.federal), dollars(s.provincial), dollars(s.cpp)];
};

describe('the home page calculator: Ontario, age 30, one job', () => {
  /**
   * Pay, kept, federal tax, Ontario tax, CPP and EI. An outside review on 2026-12-31 recalculated these ten rows by hand and matched each to the dollar.
   * The Ontario figure includes the health premium, the low-income tax reduction and the LIFT credit. CPP includes the second contribution.
   */
  test.each([
    [3000, 2951, 0, 0, 49], [15_000, 14_071, 0, 0, 929], [20_000, 18_589, 103, 0, 1308], [35_000, 29_989, 2044, 522, 2445], [55_000, 43_861, 4632, 2546, 3961],
    [75_000, 56_926, 8259, 4446, 5370], [100_000, 74_206, 13_302, 6723, 5770], [150_000, 104_320, 25_302, 14_608, 5770], [200_000, 131_278, 38_877, 24_076, 5770], [250_000, 156_546, 53_524, 34_161, 5770],
  ])('2026: $%i', (...expected) => { expect(row(2026, expected[0])).toEqual(expected); });

  /**
   * The same ten for 2027, from the January 2027 payroll formulas (T4127, 124th edition). Five 2027 paycheques match CRA's payroll calculator to the cent in the tax engine's own tests.
   * These rows guard against an unplanned change. Ontario's LIFT credit is not published for 2027, so it is not in these figures; that is why $35,000 pays more Ontario tax than in 2026.
   */
  test.each([
    [3000, 2951, 0, 0, 49], [15_000, 14_093, 0, 0, 907], [20_000, 18_681, 43, 0, 1277], [35_000, 29_350, 1987, 1277, 2385], [55_000, 44_044, 4580, 2513, 3863],
    [75_000, 57_227, 8109, 4391, 5272], [100_000, 74_437, 13_131, 6634, 5798], [150_000, 104_882, 24_963, 14_357, 5798], [200_000, 131_997, 38_381, 23_824, 5798], [250_000, 157_265, 53_028, 33_909, 5798],
  ])('2027: $%i', (...expected) => { expect(row(2027, expected[0])).toEqual(expected); });

  test('the chart runs to the same maximum as the box and the slider', () => {
    const t = tables['2026'];
    if (!t?.ontario) throw new Error('No 2026 tables');
    const curve = payCurve(2026, t.federal, t.ontario);
    expect(curve.at(0)?.gross).toBe(0);
    expect(curve.at(-1)?.gross).toBe(TRY_MOST);
  });
});

describe('what is typed in the pay box', () => {
  test('an empty box asks for an amount and is not an error', () => { expect([tryInput(''), tryInput('   ')]).toEqual([{ kind: 'empty' }, { kind: 'empty' }]); });
  test('zero is an amount', () => { expect(tryInput('0')).toEqual({ kind: 'amount', cents: 0 }); });
  test('a negative number is refused', () => { expect(tryInput('-5000')).toEqual({ kind: 'bad' }); });
  test('letters are refused', () => { expect([tryInput('abc'), tryInput('55k')]).toEqual([{ kind: 'bad' }, { kind: 'bad' }]); });
  test('cents are rounded to whole dollars, so the parts add up to the pay', () => {
    expect([tryInput('55000.50'), tryInput('55000.49')]).toEqual([{ kind: 'amount', cents: 5_500_100 }, { kind: 'amount', cents: 5_500_000 }]);
    const t = tables['2026'];
    if (!t?.ontario) throw new Error('No 2026 tables');
    const s = samplePay(5_500_100, 2026, t.federal, t.ontario);
    expect(dollars(s.keep) + dollars(s.federal) + dollars(s.provincial) + dollars(s.cpp)).toBeGreaterThanOrEqual(55_000);
    expect(s.keep + s.federal + s.provincial + s.cpp).toBe(5_500_100);
  });
  test('a comma or a space between thousands is read', () => { expect([tryInput('55,000'), tryInput('55 000'), tryInput('$55,000')]).toEqual(Array(3).fill({ kind: 'amount', cents: 5_500_000 })); });
  test('the maximum is taken and one dollar more is refused', () => {
    expect(tryInput('250000')).toEqual({ kind: 'amount', cents: TRY_MOST });
    expect(tryInput('250001')).toEqual({ kind: 'bad' });
  });
});
