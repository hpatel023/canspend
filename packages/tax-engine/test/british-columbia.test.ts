import { describe, expect, it } from 'vitest';
import { Exact, type Household, calculateYear } from '../src/index.ts';
import { formulaTax } from '../src/table.ts';
import { FEDERAL, OTHERS, dollars } from './tables.ts';

// Form BC428 for 2027: brackets from T4127, credits from the province's own page. Every figure below is worked out by hand from those two.
const federal = FEDERAL[2027];
const year = (adults: Household['adults'], rest: Partial<Household> = {}) => calculateYear({ residence: 'bc', adults, ...rest }, federal, null, OTHERS.bc);
const job = (pay: number) => [{ province: 'bc' as const, pay: dollars(pay) }];
const born = (age: number): string => `${String(2027 - age)}-01-01`;
type Result = ReturnType<typeof year>;
const line = (r: Result, id: string, adult = 0): number => r.adults[adult]?.lines.find((l) => l.line === id)?.cents ?? 0;
const tax = (r: Result, adult = 0): number => r.adults[adult]?.provincialTax ?? -1;

describe('British Columbia, one person', () => {
  it('follows the payroll formula for a worker with no other credits, to within its rounding', () => {
    for (let pay = 0; pay <= 300_000; pay += 7_500) {
      const r = year([{ birthDate: born(35), jobs: job(pay) }]);
      const payroll = formulaTax(OTHERS.bc, federal, Exact.of(r.adults[0]?.taxableIncome ?? 0), undefined, Exact.of(line(r, '30800') + line(r, '31200'))).round();
      // The payroll guide rounds each bracket's constant to a whole dollar.
      expect(Math.abs(tax(r) - payroll), String(pay)).toBeLessThanOrEqual(51);
      expect(r.omissions).toEqual([]);
    }
  });
  it('gives a senior the age and pension amounts and the tax reduction', () => {
    // 5.6% × 40,000 = 2,240.00; 5.6% × (13,216 + 5,927 + 1,000) = 1,128.01; 690 − 3.56% × (40,000 − 25,570) = 176.29.
    const r = year([{ birthDate: born(70), income: { pension: dollars(40_000) } }]);
    expect(line(r, 'bc-tax-reduction')).toBe(dollars(176.29));
    expect(tax(r)).toBe(dollars(935.7));
    expect(r.omissions).toEqual([]);
  });
  it('leaves out the age amount above the threshold, and says so', () => {
    const r = year([{ birthDate: born(70), income: { pension: dollars(50_000) } }]);
    expect(line(r, '58080')).toBe(0);
    expect(r.omissions).toContain('age-credit-provincial');
    expect(year([{ birthDate: born(70), income: { pension: dollars(44_119) } }]).omissions).toEqual([]);
  });
  it('credits 12% and 1.96% of the taxable amount of dividends', () => {
    const eligible = year([{ birthDate: born(40), jobs: job(60_000), income: { eligibleDividends: dollars(10_000) } }]);
    expect(line(eligible, '61520')).toBe(dollars(13_800 * 0.12));
    const other = year([{ birthDate: born(40), jobs: job(60_000), income: { otherDividends: dollars(10_000) } }]);
    expect(line(other, '61520')).toBe(dollars(11_500 * 0.0196));
  });
  it('credits donations at 5.6% and 16.8%, or 20.5% where income is in the top bracket', () => {
    const saved = (pay: number): number => tax(year([{ birthDate: born(40), jobs: job(pay) }])) - tax(year([{ birthDate: born(40), jobs: job(pay) }], { donations: dollars(1_200) }));
    expect(saved(80_000)).toBe(dollars(200 * 0.056 + 1_000 * 0.168));
    expect(saved(300_000)).toBe(dollars(200 * 0.056 + 1_000 * 0.205));
  });
  it('takes $2,748 or 3% of net income off medical costs, whichever is less', () => {
    const with5000 = (pay: number): Result => year([{ birthDate: born(40), jobs: job(pay) }], { medicalExpenses: dollars(5_000) });
    expect(line(with5000(150_000), '58769')).toBe(dollars(5_000 - 2_748));
    const r = with5000(60_000);
    expect(line(r, '58769')).toBe(dollars(5_000) - Math.round((r.adults[0]?.netIncome ?? 0) * 0.03));
  });
  it('uses only the tuition that lowers tax to zero', () => {
    const r = year([{ birthDate: born(20), jobs: job(20_000), tuition: dollars(15_000) }]);
    const before = dollars(13_216) + line(r, '30800') + line(r, '31200');
    expect(line(r, '58560')).toBe((r.adults[0]?.taxableIncome ?? 0) - before);
    expect(tax(r)).toBe(0);
    expect(year([{ birthDate: born(20), jobs: job(20_000), tuitionCarriedForward: dollars(100) }]).omissions).toContain('provincial-tuition-carried');
  });
});

describe('British Columbia, families', () => {
  it('shrinks the spouse amount by income above $1,132', () => {
    const spouse = (interest: number): number => {
      const r = year([{ birthDate: born(40), jobs: job(90_000) }, { birthDate: born(40), income: { interest: dollars(interest) } }]);
      return Math.max(line(r, '58120', 0), line(r, '58120', 1));
    };
    expect([0, 1_132, 1_133, 5_000, 12_449, 13_000].map(spouse)).toEqual([11_317, 11_317, 11_316, 7_449, 0, 0].map(dollars));
  });
  it('gives a single parent the amount for a child', () => {
    const r = year([{ birthDate: born(35), jobs: job(60_000) }], { children: [{ birthDate: '2020-05-01' }] });
    expect(line(r, '58160')).toBe(dollars(11_317));
  });
  it('tops a low-income partner with an impairment up to the caregiver amount', () => {
    const r = year([{ birthDate: born(40), jobs: job(90_000) }, { birthDate: born(40), infirm: true, income: { interest: dollars(9_000) } }]);
    // Spouse amount 12,449 − 9,000 = 3,449; caregiver amount 5,784 − 3,449.
    const all = (id: string): number => line(r, id, 0) + line(r, id, 1);
    expect([all('58120'), all('58175'), all('58185')]).toEqual([dollars(3_449), dollars(2_335), 0]);
  });
  it('moves what a partner cannot use: disability amount first, then up to $5,000 of tuition', () => {
    const base = [{ birthDate: born(40), jobs: job(90_000) }] as const;
    const disabled = year([...base, { birthDate: born(40), disability: true }]);
    expect(Math.max(line(disabled, '58640', 0), line(disabled, '58640', 1))).toBe(dollars(9_913));
    const student = year([...base, { birthDate: born(40), tuition: dollars(8_000) }]);
    expect(Math.max(line(student, '58640', 0), line(student, '58640', 1))).toBe(dollars(5_000));
  });
  it('never adds the Ontario premium, surtax or Ontario notes', () => {
    const r = year([{ birthDate: born(40), jobs: job(150_000) }], { children: [{ birthDate: '2022-05-01', childcare: dollars(5_000) }], medicalExpenses: dollars(9_000) });
    expect(r.adults[0]?.lines.map((l) => l.line).filter((id) => id === 'surtax' || id.startsWith('ontario'))).toEqual([]);
    expect(r.omissions.filter((o) => o.includes('ontario') || o === 'provincial-basic')).toEqual([]);
  });
});
