import { describe, expect, it } from 'vitest';
import { type Adult, type AdultResult, type Household, calculateYear } from '../src/index.ts';
import { FEDERAL, ONTARIO, type Year, dollars } from './tables.ts';

const run = (household: Omit<Household, 'residence'>, year: Year = 2025) =>
  calculateYear({ residence: 'on', ...household }, FEDERAL[year], ONTARIO[year]);
const worker = (pay: number, birthDate = '1988-05-10'): Adult => ({ birthDate, jobs: [{ province: 'on', pay: dollars(pay) }] });
const line = (adult: AdultResult | undefined, id: string): number => (adult?.lines.find((l) => l.line === id)?.cents ?? 0) / 100;
const within = (actual: number | null, expected: number): void => {
  expect(actual).not.toBeNull();
  expect(Math.abs((actual ?? 0) - dollars(expected))).toBeLessThanOrEqual(2);
};

/** Expected values were worked out by hand, line by line, from the 2025 T1, schedules 6 and 8, and form ON428. */
describe('matches the 2025 forms', () => {
  it('single adult earning $60,000', () => {
    const [a] = run({ adults: [worker(60_000)] }).adults;
    expect([line(a, '30800'), line(a, '22215'), line(a, '31200'), line(a, '23600')]).toEqual([2796.75, 565, 984, 59_435]);
    within(a?.federalTax ?? null, 5641.47); // 8,741.68 less 14.5% of 21,380.75
    within(a?.provincialTax ?? null, 3035.32); // 3,269.97 less 834.65, plus a 600 health premium
  });
  it('one-earner couple with two children, $90,000', () => {
    const r = run({ adults: [worker(90_000), { birthDate: '1990-01-01' }], children: [{ birthDate: '2022-03-01' }, { birthDate: '2018-03-01' }] });
    const [a] = r.adults;
    expect([line(a, '22215'), line(a, '30300'), line(a, '58120'), line(a, '23600')]).toEqual([1074, 16_129, 10_823, 88_926]);
    within(a?.federalTax ?? null, 9253.77);
    within(a?.provincialTax ?? null, 5304.22);
    within(r.totalPayable, 14_557.99);
  });
  it('single parent earning $40,000 with $6,000 of child care', () => {
    const r = run({ adults: [worker(40_000)], children: [{ birthDate: '2020-06-01', childcare: dollars(6000) }] });
    const [a] = r.adults;
    expect([line(a, '21400'), line(a, '30400'), line(a, '23600')]).toEqual([6000, 16_129, 33_635]);
    expect(a?.federalTax).toBe(0);
    within(a?.provincialTax ?? null, 300); // the tax reduction removes the rest; the health premium stays
    within(a?.refundableCredits ?? null, 2363.6); // Canada workers benefit
    expect(r.omissions).toContain('ontario-child-care-credit');
  });
  it('self-employed person earning $80,000', () => {
    const r = run({ adults: [{ birthDate: '1980-02-02', selfEmployment: dollars(80_000) }] });
    const [a] = r.adults;
    expect([line(a, '31000'), line(a, '22200')]).toEqual([3356.1, 5408.1]);
    within(a?.cppPayable ?? null, 8764.2);
    within(a?.federalTax ?? null, 9023.5);
    within(a?.provincialTax ?? null, 4593.62);
    within(r.totalPayable, 22_381.32);
  });
});

it('large credits in 2026 get the top-up credit at 7.14%', () => {
  const [a] = run({ adults: [worker(200_000)], medicalExpenses: dollars(80_000) }, 2026).adults;
  // Credit amounts 16,084.75 + 3,519.45 + 1,123.07 + 1,501 + 77,110 = 99,338.27. (99,338.27 - 58,523) x 14% x 7.14% = 407.99.
  expect(line(a, '34990')).toBe(407.99);
});

describe('household situations', () => {
  it('two earners each pay their own tax when no credit moves between them', () => {
    // Above the income where Ontario's LIFT credit, which looks at family income, has ended.
    const both = run({ adults: [worker(100_000), worker(55_000)] });
    const apart = run({ adults: [worker(100_000)] }).totalPayable ?? 0;
    expect(both.totalPayable).toBe(apart + (run({ adults: [worker(55_000)] }).totalPayable ?? 0));
  });
  it('counts family income when it reduces the LIFT credit', () => {
    const alone = run({ adults: [worker(50_000)] }).adults[0];
    const couple = run({ adults: [worker(100_000), worker(50_000)] }).adults[1];
    expect(line(alone, '62140')).toBe(23.25); // 875 less 5% of (49,535 - 32,500)
    expect(line(couple, '62140')).toBe(0);
  });
  it('two jobs: too much EI comes back, and extra CPP covers the second contribution', () => {
    const adult: Adult = { birthDate: '1988-05-10', jobs: [{ province: 'on', pay: dollars(40_000) }, { province: 'on', pay: dollars(40_000) }] };
    const [a] = run({ adults: [adult] }).adults;
    expect(line(a, '45000')).toBe(234.52);
    expect(line(a, '44800')).toBe(0);
    expect(line(a, '22215')).toBe(678 + 309.4);
  });
  it('job and self-employment together never exceed the yearly CPP limit', () => {
    const [a] = run({ adults: [{ ...worker(70_000), selfEmployment: dollars(50_000) }] }).adults;
    // $1,300 is left at the base rate and $9,900 at the second rate, both halves paid.
    within(a?.cppPayable ?? null, 1300 * 0.119 + 9900 * 0.08);
  });
  it('shared custody: only the parent who claims the child gets the dependant credit', () => {
    const child = { birthDate: '2016-06-01' };
    const claiming = run({ adults: [worker(55_000)], children: [child] });
    const other = run({ adults: [worker(55_000)], children: [{ ...child, claimAsDependant: false }] });
    expect(line(claiming.adults[0], '30400')).toBe(16_129);
    expect(line(other.adults[0], '30400')).toBe(0);
  });
  it('living in Ontario and working in Manitoba is taxed in Ontario', () => {
    const job = { pay: dollars(60_000), taxDeducted: dollars(12_000) };
    const away = run({ adults: [{ birthDate: '1988-05-10', jobs: [{ ...job, province: 'mb' }] }] });
    const home = run({ adults: [{ birthDate: '1988-05-10', jobs: [{ ...job, province: 'on' }] }] });
    expect(away).toEqual(home);
    expect(away.refund).toBe(dollars(12_000) - (away.totalPayable ?? 0));
  });
  it('gives no total when Quebec rules are needed', () => {
    const r = run({ adults: [{ birthDate: '1988-05-10', jobs: [{ province: 'qc', pay: dollars(60_000) }] }] });
    expect(r.totalPayable).toBeNull();
    expect(r.refund).toBeNull();
    expect(r.omissions).toContain('quebec-work');
    const resident = calculateYear({ residence: 'qc', adults: [worker(60_000)] }, FEDERAL[2025], null);
    expect(resident.totalPayable).toBeNull();
    expect(resident.adults[0]?.provincialTax).toBeNull();
  });
  it('senior couple: splitting pension income lowers their total', () => {
    const adults: [Adult, Adult] = [
      { birthDate: '1955-01-01', income: { pension: dollars(70_000), oas: dollars(8800), cppBenefits: dollars(12_000) } },
      { birthDate: '1957-01-01', income: { oas: dollars(8800), cppBenefits: dollars(5000) } },
    ];
    const split = run({ adults });
    const [a, b] = split.adults;
    expect(split.choices.pensionSplit?.from).toBe(0);
    expect(split.choices.pensionSplit?.cents).toBeLessThanOrEqual(dollars(35_000));
    expect([line(a, '31400'), line(b, '31400')]).toEqual([2000, 2000]);
    // The same couple with nothing that can be split: other income is taxed alike but has no pension rules.
    const none = run({ adults: [{ birthDate: '1955-01-01', income: { other: dollars(70_000), oas: dollars(8800), cppBenefits: dollars(12_000) } }, adults[1]] });
    expect(split.totalPayable).toBeLessThan((none.totalPayable ?? 0) - dollars(1000));
  });
  it('repays OAS and EI above their income limits', () => {
    const [senior] = run({ adults: [{ birthDate: '1950-01-01', income: { oas: dollars(8800), other: dollars(104_654) } }] }).adults;
    expect(senior?.benefitRepayment).toBe(dollars((113_454 - 93_454) * 0.15));
    const [laidOff] = run({ adults: [{ birthDate: '1980-01-01', income: { eiRegular: dollars(10_000), other: dollars(92_125) } }] }).adults;
    expect(laidOff?.benefitRepayment).toBe(dollars(3000));
    const [parent] = run({ adults: [{ birthDate: '1980-01-01', income: { eiSpecial: dollars(10_000), other: dollars(92_125) } }] }).adults;
    expect(parent?.benefitRepayment).toBe(0);
  });
  it('does not tax social assistance, but counts it in net income', () => {
    const [a] = run({ adults: [{ birthDate: '1980-01-01', income: { socialAssistance: dollars(12_000) } }] }).adults;
    expect([a?.netIncome, a?.taxableIncome, a?.totalPayable]).toEqual([dollars(12_000), 0, 0]);
  });
  it('saves unused tuition', () => {
    const [a] = run({ adults: [{ ...worker(25_000, '2003-01-01'), tuition: dollars(8000), fullTimeStudent: true }] }).adults;
    expect(a?.federalTax).toBe(0);
    expect(a?.refundableCredits).toBe(0);
    expect(a?.tuitionLeft).toBe(dollars(8000 - line(a, '32300')));
    expect(a?.tuitionLeft).toBeGreaterThan(0);
  });
  it('marks years without final forms as provisional and names what is missing', () => {
    expect(run({ adults: [worker(60_000)] }).provisional).toBe(false);
    const later = run({ adults: [worker(60_000)], medicalExpenses: dollars(5000) }, 2027);
    expect(later.provisional).toBe(true);
    expect(later.omissions).toEqual(expect.arrayContaining(['lift-credit', 'medical-provincial']));
  });
});

/** A small seeded generator, so a failure can be repeated. */
function seeded(seed: number): (below: number) => number {
  let state = seed;
  return (below) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % below;
  };
}

describe('rules that must always hold', () => {
  const years: Year[] = [2025, 2026, 2027];
  it.each(years)('swapping the partners changes nothing, and tax is never negative (%i)', (year) => {
    const pick = seeded(year);
    const adult = (): Adult => {
      const birthDate = `${String(1940 + pick(65))}-0${String(1 + pick(9))}-15`;
      const jobs = Array.from({ length: pick(3) }, () => ({ province: 'on' as const, pay: pick(15_000_000) }));
      return {
        birthDate,
        jobs,
        selfEmployment: pick(3) === 0 ? pick(9_000_000) - 1_000_000 : 0,
        income: { pension: pick(2) * pick(8_000_000), rrif: pick(2) * pick(3_000_000), oas: pick(2) * 880_000, eiRegular: pick(4) === 0 ? pick(2_000_000) : 0, eligibleDividends: pick(4) === 0 ? pick(4_000_000) : 0 },
        disability: pick(5) === 0,
        tuition: pick(4) === 0 ? pick(1_000_000) : 0,
        infirm: pick(8) === 0,
        studyWeeks: pick(4) === 0 ? pick(52) : 0,
        unableToCareWeeks: pick(8) === 0 ? pick(52) : 0,
        otherTaxDeducted: 500_000,
        pensionTaxDeducted: pick(500_000),
      };
    };
    for (let i = 0; i < 60; i++) {
      const [a, b] = [adult(), adult()];
      const shared = {
        children: Array.from({ length: pick(4) }, () => ({ birthDate: `${String(2004 + pick(20))}-05-05`, childcare: pick(1_000_000), disability: pick(5) === 0, infirm: pick(6) === 0, netIncome: pick(4) === 0 ? pick(3_000_000) : 0 })),
        dependants: pick(4) === 0 ? [{ netIncome: pick(3_000_000), relation: 'parent' as const, livesWithYou: true, disability: pick(2) === 0 }] : [],
        medicalExpenses: pick(2) * pick(900_000),
        donations: pick(2) * pick(500_000),
      };
      const one = run({ adults: [a, b], ...shared }, year);
      const two = run({ adults: [b, a], ...shared }, year);
      const kept = (r: typeof one): number => r.adults.reduce((total, x) => total + x.tuitionLeft, 0);
      expect([two.totalPayable, two.refund, kept(two)], `case ${String(i)}: ${JSON.stringify([a, b, shared])}`).toEqual([one.totalPayable, one.refund, kept(one)]);
      for (const x of one.adults) {
        expect(x.federalTax).toBeGreaterThanOrEqual(0);
        expect(x.provincialTax).toBeGreaterThanOrEqual(0);
        expect(Object.values(x.lines).every((l) => Number.isSafeInteger(l.cents))).toBe(true);
      }
    }
  });
  it.each(years)('one more dollar of income never causes a jump in tax (%i)', (year) => {
    const limits = [...FEDERAL[year].thresholds, ...ONTARIO[year].thresholds, 2_000_000, 3_600_000, 4_800_000, 7_200_000, 20_000_000];
    const total = (cents: number): number => run({ adults: [{ birthDate: '1980-01-01', income: { other: cents } }] }, year).totalPayable ?? NaN;
    for (const limit of limits) {
      for (const offset of [-200, -100, 0, 100, 200]) {
        const at = Math.max(0, limit + offset);
        const change = total(at + 100) - total(at);
        expect(change).toBeGreaterThanOrEqual(0);
        expect(change).toBeLessThanOrEqual(80);
      }
    }
  });
  it.each([[2025, 4034.1, 396, 1077.48], [2026, 4230.45, 416, 1123.07], [2027, 4209, 428, 1161.12]] as const)('contributions stop at the %i maximums', (year, cpp, cpp2, ei) => {
    expect(run({ adults: [worker(300_000)] }, year).adults[0]?.cppAndEi).toBe(dollars(cpp + cpp2 + ei));
  });
});
