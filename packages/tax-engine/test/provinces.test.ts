import { describe, expect, it } from 'vitest';
import { type Household, calculatePay, calculateYear } from '../src/index.ts';
import { FEDERAL, ONTARIO, OTHERS, PLACES, dollars } from './tables.ts';

const federal = FEDERAL[2027];
/** One month's provincial or territorial tax with no CPP or EI, so that the answer can be worked by hand from guide T4127. */
const month = (province: (typeof PLACES)[number], monthly: number, provincialClaim?: number): number | null =>
  calculatePay({ province, periodsPerYear: 12, pay: dollars(monthly), cppExempt: true, eiExempt: true, ...(provincialClaim === undefined ? {} : { provincialClaim: dollars(provincialClaim) }) }, federal, OTHERS[province]).provincialTax;

/**
 * Each answer is worked by hand from T4127, 124th edition (effective January 1, 2027): the rate and constant of table 8.1,
 * the basic amount of table 8.2 and the formulas of chapters 2 and 4. The numbers below are typed from the guide, not read from the data files.
 */
describe('provincial and territorial tax on $60,000 a year follows the payroll guide', () => {
  it.each([
    ['nl', '0.145 × 60,000 − 2,677 − 0.087 × 15,495', 4674.935],
    ['pe', '0.1347 × 60,000 − 1,347 − 0.095 × 15,000', 5310],
    ['ns', '0.1495 × 60,000 − 1,976 − 0.0879 × 12,350', 5908.435],
    ['nb', '0.14 × 60,000 − 2,470 − 0.094 × 14,019', 4612.214],
    ['mb', '0.1275 × 60,000 − 917 − 0.108 × 15,780', 5028.76],
    ['sk', '0.125 × 60,000 − 1,119 − 0.105 × 21,411', 4132.845],
    ['ab', '0.08 × 60,000 − 0.08 × 23,225; the supplemental credit is nil', 2942],
    ['bc', '0.077 × 60,000 − 1,058 − 0.056 × 13,216; income is above the reduction', 2821.904],
    ['yt', '0.064 × 60,000 − 0.064 × 16,879 − 0.064 × 1,540', 2661.184],
    ['nt', '0.086 × 60,000 − 1,468 − 0.059 × 18,672', 2590.352],
    ['nu', '0.07 × 60,000 − 1,718 − 0.04 × 20,170', 1675.2],
  ] as const)('%s: %s', (province, _working, year) => {
    expect(month(province, 5000)).toBe(dollars(year / 12));
  });
});

describe('the items one province adds', () => {
  it('British Columbia: the reduction shrinks by 3.56% of income above $25,570', () => {
    // Tax 0.056 × 30,000 − 0.056 × 13,216 = 939.904. Reduction 690 − 4,430 × 0.0356 = 532.292.
    expect(month('bc', 2500)).toBe(dollars((939.904 - 532.292) / 12));
  });
  it('British Columbia: the reduction never pays more than the tax', () => {
    // Tax 0.056 × 24,000 − 0.056 × 13,216 = 603.904, which is under the $690 reduction.
    expect(month('bc', 2000)).toBe(0);
  });
  it('Alberta: the supplemental credit is a quarter of the credits above $4,993.92', () => {
    // A TD1AB claim of $70,000 gives 0.08 × 70,000 = 5,600, so the extra credit is (5,600 − 4,993.92) × 0.25 = 151.52.
    expect(month('ab', 10000, 70000)).toBe(dollars((0.1 * 120000 - 1248 - 5600 - 151.52) / 12));
  });
  it('Manitoba: the basic amount shrinks between $200,000 and $400,000', () => {
    // At $300,000 the basic amount is 15,780 − 100,000 × 15,780 / 200,000 = 7,890.
    expect(month('mb', 25000)).toBe(dollars((0.174 * 300000 - 5567 - 0.108 * 7890) / 12));
    // At $400,000 and above there is none.
    expect(month('mb', 40000)).toBe(dollars((0.174 * 480000 - 5567) / 12));
  });
  it('Yukon: the basic amount follows the federal one, which shrinks at high income', () => {
    // At $300,000 the federal amount is at its minimum, $15,214.
    expect(month('yt', 25000)).toBe(dollars((0.128 * 300000 - 7380 - 0.064 * 15214 - 0.064 * 1540) / 12));
  });
});

describe('every province and territory', () => {
  it.each(PLACES)('%s: tax is never negative and never falls as pay rises', (province) => {
    let last = 0;
    for (let monthly = 0; monthly <= 40000; monthly += 250) {
      const tax = month(province, monthly) ?? -1;
      expect(tax).toBeGreaterThanOrEqual(last);
      last = tax;
    }
  });
  it.each(PLACES)('%s: a paycheque adds up', (province) => {
    const pay = calculatePay({ province, periodsPerYear: 26, pay: dollars(2500) }, federal, OTHERS[province]);
    expect(pay.provincialTax).not.toBeNull();
    expect(pay.takeHome).toBe(dollars(2500) - pay.cpp - pay.cpp2 - pay.ei - pay.federalTax - (pay.provincialTax ?? 0));
  });
  it('refuses a table for another province', () => {
    expect(() => calculatePay({ province: 'bc', periodsPerYear: 12, pay: dollars(5000) }, federal, ONTARIO[2027])).toThrow('not bc');
  });
});

describe('a year in another province', () => {
  const household: Household = { residence: 'bc', adults: [{ birthDate: '1990-01-01', jobs: [{ province: 'bc', pay: dollars(60000) }] }] };
  it('uses the province’s rates, basic amount and the CPP and EI credits, and says what is left out', () => {
    const result = calculateYear(household, federal, null, OTHERS.bc);
    const [adult] = result.adults;
    const line = (id: string): number => adult?.lines.find((l) => l.line === id)?.cents ?? 0;
    const credits = dollars(13216) + line('30800') + line('31200');
    expect(line('30800')).toBeGreaterThan(0);
    expect(adult?.provincialTax).toBe(Math.round((0.077 * (adult?.taxableIncome ?? 0) - dollars(1058) - 0.056 * credits)));
    expect(result.omissions).toContain('provincial-basic');
    expect(result.omissions).not.toContain('provincial-tax');
  });
  it('still reports that provincial tax is missing when the province has no numbers', () => {
    const result = calculateYear(household, federal, null);
    expect(result.adults[0]?.provincialTax).toBeNull();
    expect(result.omissions).toContain('provincial-tax');
  });
  it('ignores numbers that belong to another province', () => {
    expect(calculateYear(household, federal, null, OTHERS.ab).adults[0]?.provincialTax).toBeNull();
  });
  it('leaves Ontario on its own, fuller calculation', () => {
    const ontario: Household = { residence: 'on', adults: [{ birthDate: '1990-01-01', jobs: [{ province: 'on', pay: dollars(60000) }] }] };
    expect(calculateYear(ontario, federal, ONTARIO[2027], OTHERS.bc)).toEqual(calculateYear(ontario, federal, ONTARIO[2027]));
  });
});
