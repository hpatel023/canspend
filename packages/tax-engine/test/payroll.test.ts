import { describe, expect, it } from 'vitest';
import { type PayInput, calculatePay } from '../src/index.ts';
import { Exact } from '../src/exact.ts';
import { FEDERAL, ONTARIO, type Year, dollars } from './tables.ts';

const pay = (year: Year, input: PayInput) => calculatePay(input, FEDERAL[year], ONTARIO[year]);
const on = (periodsPerYear: number, amount: number): PayInput => ({ province: 'on', periodsPerYear, pay: dollars(amount) });
const qc = (periodsPerYear: number, amount: number): PayInput => ({ province: 'qc', periodsPerYear, pay: dollars(amount) });

/** Read from CRA's Payroll Deductions Online Calculator (version 2026-12-03) on 2026-12-30, with both basic claims. */
describe('matches the CRA payroll calculator', () => {
  it.each([
    ['2027 biweekly $2,500', 2027, on(26, 2500), 236.89, 129.39, 136.01, 41.0],
    ['2027 weekly $500', 2027, on(52, 500), 15.78, 15.4, 24.88, 8.2],
    ['2027 monthly $12,000', 2027, on(12, 12000), 1944.89, 1105.83, 673.23, 196.8],
    ['2027 semi-monthly $3,300', 2027, on(24, 3300), 372.91, 198.65, 181.36, 54.12],
    ['2026 biweekly $1,400', 2026, on(26, 1400), 85.6, 52.22, 75.29, 22.82],
    ['2026 monthly $7,000', 2026, on(12, 7000), 840.63, 438.5, 399.15, 114.1],
    ['2027 biweekly $8,000', 2027, on(26, 8000), 1554.11, 973.98, 452.26, 131.2],
    ['2026 semi-monthly $4,500', 2026, on(24, 4500), 623.27, 317.07, 259.07, 73.35],
    ['2026 biweekly $11,000', 2026, on(26, 11000), 2471.55, 1584.73, 646.49, 179.3],
    ['2027 Quebec biweekly $2,500', 2027, qc(26, 2500), 196.05, null, 149.02, 32.25],
    ['2026 Quebec monthly $9,000', 2026, qc(12, 9000), 1036.33, null, 548.63, 117.0],
  ] as const)('%s', (_name, year, input, federal, provincial, cpp, ei) => {
    // The calculator uses the maximum federal claim; a high income would otherwise lower it.
    const claim = FEDERAL[year].cents('basic-personal-max');
    const result = pay(year, { ...input, federalClaim: claim });
    expect(result).toMatchObject({
      federalTax: dollars(federal),
      provincialTax: provincial === null ? null : dollars(provincial),
      cpp: dollars(cpp),
      ei: dollars(ei),
      cpp2: 0,
    });
  });
  // One cent under the calculator. T4127 does not say how to round the steps in between.
  it('2026 weekly $450, within one cent of Ontario tax', () => {
    const r = pay(2026, { ...on(52, 450), federalClaim: FEDERAL[2026].cents('basic-personal-max') });
    expect(r).toMatchObject({ federalTax: dollars(10.45), cpp: dollars(22.77), ei: dollars(7.34), cpp2: 0 });
    expect(Math.abs((r.provincialTax ?? 0) - dollars(9.34))).toBeLessThanOrEqual(1);
  });
});

/** Guide T4032-ON, step-by-step examples, and guide T4127, chapter 4. */
describe('matches the worked examples in CRA guides', () => {
  it.each([[2026, 73.35, 21.19, 177.35], [2027, 70.88, 21.32, 173.49]] as const)('%i weekly $1,300 with an RRSP', (year, cpp, ei, tax) => {
    const r = pay(year, { ...on(52, 1300), retirementSavings: dollars(80) });
    expect([r.cpp, r.ei]).toEqual([dollars(cpp), dollars(ei)]);
    expect(Math.abs(r.federalTax + (r.provincialTax ?? 0) - dollars(tax))).toBeLessThanOrEqual(1);
  });
  it('2027 weekly $1,600 after the yearly maximums', () => {
    const r = pay(2027, { ...on(52, 1600), yearToDate: { pensionable: dollars(76800), cpp: dollars(4209), cpp2: dollars(4), ei: dollars(1161.12) } });
    expect([r.cpp, r.cpp2, r.ei]).toEqual([0, dollars(64), 0]);
    expect(Math.abs(r.federalTax + (r.provincialTax ?? 0) - dollars(271.95))).toBeLessThanOrEqual(1);
  });
  it('2027 weekly $1,000 with a $2,500 bonus after an earlier $1,500 bonus', () => {
    const r = pay(2027, { ...on(52, 1000), bonus: dollars(2500), earlierBonuses: dollars(1500), earlierBonusEnhancedCpp: dollars(14.6) });
    expect([r.cpp, r.steps.find((s) => s.id === 'enhanced-cpp-deduction')?.cents]).toEqual([dollars(197.38), dollars(34.33)]);
    // Regular tax, line by line: 14% of 51,489.88, less 2,363.06, 441.92 and 215.60, over 52 weeks. The guide gives 324.21 for the bonus.
    expect(Math.abs(r.federalTax - dollars(80.54 + 324.21))).toBeLessThanOrEqual(1);
  });
  it('taxes a bonus paid on its own as part of a normal year', () => {
    const r = pay(2027, { ...on(52, 0), bonus: dollars(5000), usualPay: dollars(1100) });
    // Without the bonus: 52 x (1,100 - 10.33) = 56,662.84, taxed at 14%. With it: 4,950.67 more, taxed at 20.5% less 3,903.
    // Then 14% of the bonus's base CPP (237.50) and EI (82.00) comes off.
    expect(Math.abs(r.federalTax - dollars(8727.77 - 7932.8 - 33.25 - 11.48))).toBeLessThanOrEqual(2);
  });
  it('rounds the bracket constants as table 8.1 does', () => {
    const constants = (table: (typeof FEDERAL)[Year]) => table.thresholds.map((t) => table.payrollBracket(Exact.of(t + 1)).constant / 100);
    expect(constants(FEDERAL[2027])).toEqual([0, 3903, 10508, 16092, 26701]);
    expect(constants(FEDERAL[2026])).toEqual([0, 3804, 10241, 15685, 26024]);
    expect(constants(ONTARIO[2027])).toEqual([0, 2256, 4468, 5968, 8168]);
    expect(constants(ONTARIO[2026])).toEqual([0, 2210, 4376, 5876, 8076]);
  });
});

describe('contributions through the year', () => {
  it.each([[2026, 4230.45, 416, 1123.07], [2027, 4209, 428, 1161.12]] as const)('stop at the %i maximums', (year, cppMax, cpp2Max, eiMax) => {
    const total = { pensionable: 0, cpp: 0, cpp2: 0, ei: 0 };
    for (let i = 0; i < 26; i++) {
      const r = pay(year, { ...on(26, 6000), yearToDate: { ...total } });
      total.pensionable += dollars(6000);
      total.cpp += r.cpp;
      total.cpp2 += r.cpp2;
      total.ei += r.ei;
    }
    expect(total).toMatchObject({ cpp: dollars(cppMax), cpp2: dollars(cpp2Max), ei: dollars(eiMax) });
  });
  it('taxes a bonus on top of regular pay', () => {
    const plain = pay(2027, on(26, 2500));
    const withBonus = pay(2027, { ...on(26, 2500), bonus: dollars(3000) });
    expect(withBonus.federalTax).toBeGreaterThan(plain.federalTax);
    expect(withBonus.takeHome).toBeGreaterThan(plain.takeHome ?? 0);
  });
  it('rejects amounts that are not whole cents', () => {
    expect(() => pay(2027, { province: 'on', periodsPerYear: 26, pay: 10.5 })).toThrow();
    expect(() => pay(2027, { province: 'on', periodsPerYear: 26, pay: -1 })).toThrow();
  });
});
