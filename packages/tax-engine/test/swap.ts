import { expect, it } from 'vitest';
import { type Adult, type Household, calculateYear } from '../src/index.ts';
import { FEDERAL, ONTARIO, type Year } from './tables.ts';

const run = (household: Omit<Household, 'residence'>, year: Year) => calculateYear({ residence: 'on', ...household }, FEDERAL[year], ONTARIO[year]);

/** A small seeded generator, so a failure can be repeated. */
function seeded(seed: number): (below: number) => number {
  let state = seed;
  return (below) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % below;
  };
}

/** Checks 60 random couples. Each year has its own file, so the three run side by side. */
export function swapPartners(year: Year): void {
  it(`swapping the partners changes nothing, and tax is never negative (${String(year)})`, { timeout: 60_000 }, () => {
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
}
