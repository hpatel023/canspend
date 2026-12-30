import { describe, expect, it } from 'vitest';
import { type Adult, type AdultResult, type Child, type Dependant, type Household, calculateYear } from '../src/index.ts';
import { FEDERAL, ONTARIO, type Year, dollars } from './tables.ts';

/** Expected values come from the lines of the 2025 forms named in each test. */
const run = (household: Omit<Household, 'residence'>, year: Year = 2025) =>
  calculateYear({ residence: 'on', ...household }, FEDERAL[year], ONTARIO[year]);
const worker = (pay: number, more: Partial<Adult> = {}): Adult => ({ birthDate: '1988-05-10', jobs: [{ province: 'on', pay: dollars(pay) }], ...more });
const line = (adult: AdultResult | undefined, id: string): number => (adult?.lines.find((l) => l.line === id)?.cents ?? 0) / 100;
const lines = (adult: AdultResult | undefined, ids: string[]): number[] => ids.map((id) => line(adult, id));
const toddler = (childcare = 0): Child => ({ birthDate: '2021-05-05', childcare: dollars(childcare) });
const parent = (netIncome: number, more: Partial<Dependant> = {}): Dependant => ({ netIncome: dollars(netIncome), relation: 'parent', livesWithYou: true, ...more });

describe('child care, form T778', () => {
  it('part B counts an eligible child who had no expenses', () => {
    const r = run({ adults: [worker(120_000), worker(60_000)], children: [toddler(14_000), toddler()] });
    expect(line(r.adults[1], '21400')).toBe(14_000); // least of 16,000, 14,000 and two-thirds of 60,000
  });
  it('leaves out a child who is too old', () => {
    const r = run({ adults: [worker(60_000)], children: [toddler(2000), { birthDate: '2008-02-02', childcare: dollars(5000) }] });
    expect(line(r.adults[0], '21400')).toBe(2000);
  });
  it('part C lets the higher earner claim while the other studies', () => {
    const student = (more: Partial<Adult> = {}): Adult => ({ birthDate: '1990-01-01', fullTimeStudent: true, ...more });
    const r = run({ adults: [worker(90_000), student({ studyWeeks: 35 })], children: [toddler(8000)] });
    expect(line(r.adults[0], '21400')).toBe(7000); // 2.5% of 8,000 for 35 weeks
    expect(r.omissions).not.toContain('childcare-study-weeks');
    expect(run({ adults: [worker(90_000), student()], children: [toddler(8000)] }).omissions).toContain('childcare-study-weeks');
  });
  it('part D adds to the claim of a single parent who studies', () => {
    const adult = worker(6000, { income: { other: dollars(10_000) } });
    const child = [toddler(8000)];
    expect(line(run({ adults: [adult], children: child }).adults[0], '21400')).toBe(4000);
    expect(line(run({ adults: [{ ...adult, studyWeeks: 10 }], children: child }).adults[0], '21400')).toBe(6000);
    expect(line(run({ adults: [{ ...adult, studyWeeks: 40 }], children: child }).adults[0], '21400')).toBe(8000);
  });
  it('counts taxable scholarships and CPP disability as earned income', () => {
    for (const kind of ['taxableScholarships', 'cppDisability'] as const) {
      const r = run({ adults: [worker(6000, { income: { [kind]: dollars(24_000) } })], children: [toddler(8000)] });
      expect(line(r.adults[0], '21400')).toBe(8000);
    }
  });
});

describe('dependants, schedule 5 and the disability worksheets', () => {
  it('reduces a disability transfer by the income of the dependant', () => {
    const child = (net: number): Child => ({ birthDate: '2000-01-01', disability: true, netIncome: dollars(net) });
    const transferred = (net: number): number[] => lines(run({ adults: [worker(80_000)], children: [child(net)] }).adults[0], ['31800', '58480']);
    expect(transferred(0)).toEqual([10_138, 10_298]);
    expect(transferred(20_000)).toEqual([10_138 + 16_129 - 20_000, 10_298 + 12_747 - 20_000]);
    expect(transferred(40_000)).toEqual([0, 0]);
    expect(run({ adults: [worker(80_000)], children: [child(20_000)] }).omissions).toContain('dependant-own-credits');
  });
  it('gives no child credits when the other parent claims them', () => {
    const child: Child = { birthDate: '2016-06-01', infirm: true, disability: true };
    const ids = ['30400', '30500', '31800', '58160', '58480'];
    expect(lines(run({ adults: [worker(80_000)], children: [{ ...child, claimAsDependant: false }] }).adults[0], ids)).toEqual([0, 0, 0, 0, 0]);
    expect(lines(run({ adults: [worker(80_000)], children: [child] }).adults[0], ids)).toEqual([16_129, 2687, 10_138 + 5914, 10_823, 10_298 + 6007]);
  });
  it('lets a single adult claim a parent they live with', () => {
    const ids = ['30400', '30425', '30450', '58160', '58185'];
    const claim = (d: Dependant): number[] => lines(run({ adults: [worker(80_000)], dependants: [d] }).adults[0], ids);
    expect(claim(parent(0))).toEqual([16_129 + 2687, 0, 0, 10_823, 0]);
    expect(claim(parent(15_000))).toEqual([3816, 8601 - 3816, 0, 0, 6008]);
    expect(claim(parent(0, { livesWithYou: false }))).toEqual([0, 0, 8601, 0, 6008]);
    expect(claim(parent(0, { relation: 'other' }))).toEqual([0, 0, 8601, 0, 6008]);
  });
  it('treats an adult child with an impairment as a caregiver claim', () => {
    const adults: [Adult, Adult] = [worker(80_000), worker(70_000)];
    const r = run({ adults, children: [{ birthDate: '2000-01-01', infirm: true }] });
    expect(r.adults.map((a) => line(a, '30450')).sort((a, b) => a - b)).toEqual([0, 8601]);
  });
  it('picks the best dependant, whatever the order', () => {
    const earns: Child = { birthDate: '2010-01-01', netIncome: dollars(12_000) };
    const none: Child = { birthDate: '2012-01-01' };
    const one = run({ adults: [worker(70_000)], children: [earns, none] });
    expect(line(one.adults[0], '30400')).toBe(16_129);
    expect(run({ adults: [worker(70_000)], children: [none, earns] }).totalPayable).toBe(one.totalPayable);
  });
  it('gives the Ontario caregiver amount for relatives, not for a spouse', () => {
    const r = run({ adults: [worker(80_000), { birthDate: '1988-01-01', infirm: true, income: { other: dollars(15_000) } }] });
    expect(r.adults.map((a) => line(a, '58185'))).toEqual([0, 0]);
    expect(line(r.adults[0], '30300') + line(r.adults[0], '30425')).toBeGreaterThan(0);
  });
});

describe('contributions, benefits and tax withheld', () => {
  it.each([['2007-06-15', 6], ['1955-06-15', 6]] as const)('counts pay only for the months CPP applied (born %s)', (birthDate, months) => {
    const [a] = run({ adults: [worker(20_000, { birthDate })] }).adults;
    // Half the pay, less half the exemption, at 5.95%; plus EI at 1.64% on all of it.
    expect(a?.cppAndEi).toBe(dollars(((20_000 * months) / 12 - 1750) * 0.0595 + 328));
  });
  it('does not repay EI for someone with no regular benefits in ten years', () => {
    const adult = (more: Partial<Adult>): Adult => ({ birthDate: '1980-01-01', income: { eiRegular: dollars(10_000), other: dollars(92_125) }, ...more });
    expect(run({ adults: [adult({ noRegularEiInTenYears: true })] }).adults[0]?.benefitRepayment).toBe(0);
    expect(run({ adults: [adult({})] }).omissions).toContain('ei-repayment-exemption');
    expect(run({ adults: [adult({ noRegularEiInTenYears: false })] }).omissions).not.toContain('ei-repayment-exemption');
  });
  it('shows no provincial tax or refund for either adult when one works in Quebec', () => {
    const quebec: Adult = { birthDate: '1988-05-10', jobs: [{ province: 'qc', pay: dollars(60_000), taxDeducted: dollars(9000) }] };
    for (const a of run({ adults: [quebec, worker(50_000)] }).adults) {
      expect([a.provincialTax, a.totalPayable, a.refund]).toEqual([null, null, null]);
      expect(a.lines.some((l) => l.line === '42800')).toBe(false);
    }
  });
  it('moves the tax withheld along with split pension income (form T1032, step 5)', () => {
    const giver: Adult = { birthDate: '1955-01-01', income: { pension: dollars(70_000) }, otherTaxDeducted: dollars(14_000) };
    const other: Adult = { birthDate: '1957-01-01' };
    const r = run({ adults: [{ ...giver, pensionTaxDeducted: dollars(14_000) }, other] });
    const share = (r.choices.pensionSplit?.cents ?? 0) / dollars(70_000);
    expect(share).toBeGreaterThan(0);
    expect(r.adults[1]?.taxPaid).toBe(Math.round(dollars(14_000) * share));
    expect((r.adults[0]?.taxPaid ?? 0) + (r.adults[1]?.taxPaid ?? 0)).toBe(dollars(14_000));
    expect(run({ adults: [giver, other] }).omissions).toContain('pension-split-withholding');
  });
  it('keeps tuition that a transfer would waste', () => {
    const student: Adult = { birthDate: '2003-01-01', tuition: dollars(8000) };
    const partner = worker(12_000, { birthDate: '2002-01-01' });
    for (const adults of [[student, partner], [partner, student]] as [Adult, Adult][]) {
      expect(run({ adults }).adults.reduce((total, a) => total + a.tuitionLeft, 0)).toBe(dollars(8000));
    }
    const richer = run({ adults: [student, worker(60_000)] });
    expect(richer.adults[0]?.tuitionLeft).toBe(dollars(3000)); // $5,000 is the most that can move
  });
  it('repeats situations it does not calculate', () => {
    expect(run({ adults: [worker(60_000)], situations: ['separated-in-year'] }).omissions).toContain('separated-in-year');
  });
});
