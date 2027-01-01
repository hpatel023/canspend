import { Exact } from '@charles/tax-engine';
import { growth, levelPayment } from './loans.ts';

/** Lending rules, from data/planning.json. */
export interface MortgageRules {
  housingShare: string;
  debtShare: string;
  condoShare: string;
  testAdd: string;
  testFloor: string;
  down: { firstRate: string; firstLimitCents: number; nextRate: string; fullRate: string };
  insuredPriceBelowCents: number;
  insuredYears: number;
  insuredYearsLonger: number;
  premiums: readonly { upTo: string; rate: string }[];
  premiumsLonger: readonly { upTo: string; rate: string }[];
}
export interface AffordInput {
  /** Household income in a year, before tax. */
  incomeCents: number;
  downCents: number;
  /** Payments on other debts each month. */
  debtsCents: number;
  /** Property tax, heating and condo fees each month. */
  taxCents: number;
  heatCents: number;
  condoCents: number;
  yearlyRate: string;
  years: number;
  /** A first-time buyer or a newly built home: an insured loan can run longer. */
  firstOrNew: boolean;
}
export interface Afford {
  priceCents: number;
  /** Borrowed for the home, before the insurance premium. */
  loanCents: number;
  premiumCents: number;
  paymentCents: number;
  /** The same loan at the stress-test rate. Lenders compare this one with income. */
  testPaymentCents: number;
  testRate: string;
  /** Shorter than asked when the loan has to be insured. */
  years: number;
  /** What stops a higher price. */
  limit: 'housing' | 'debts' | 'down';
}

const part = (cents: number, rate: string): Exact => Exact.of(cents).times(Exact.rate(rate));
const STEP = 100_00;
const MOST_STEPS = 1_000_000;

/** The smallest down payment allowed for a price. */
export function minimumDown(priceCents: number, r: MortgageRules): number {
  if (priceCents >= r.insuredPriceBelowCents) return part(priceCents, r.down.fullRate).round();
  const first = Math.min(priceCents, r.down.firstLimitCents);
  return part(first, r.down.firstRate).plus(part(priceCents - first, r.down.nextRate)).round();
}

/** The rate lenders test with: the contract rate plus a margin, and never under the floor. */
export const testRate = (yearlyRate: string, r: MortgageRules): Exact => Exact.rate(yearlyRate).plus(Exact.rate(r.testAdd)).max(Exact.rate(r.testFloor));

interface Loan { loanCents: number; premiumCents: number; years: number }
/** The loan for a price, with its insurance premium when the down payment is under 20%. */
export function loanFor(priceCents: number, downCents: number, years: number, firstOrNew: boolean, r: MortgageRules): Loan {
  const loanCents = Math.max(0, priceCents - downCents);
  const insured = downCents < part(priceCents, r.down.fullRate).round();
  if (!insured) return { loanCents, premiumCents: 0, years };
  const used = Math.min(years, firstOrNew ? r.insuredYearsLonger : r.insuredYears);
  const table = used > r.insuredYears ? r.premiumsLonger : r.premiums;
  const tier = table.find((x) => !Exact.of(loanCents).isMoreThan(part(priceCents, x.upTo))) ?? table.at(-1);
  return { loanCents, premiumCents: tier ? part(loanCents, tier.rate).round() : 0, years: used };
}

/** The highest price, to the last $100, that passes the lending rules. Null when costs and debts already take all the room. */
export function affordable(i: AffordInput, r: MortgageRules): Afford | null {
  if (i.years < 1 || i.years > 40) throw new RangeError('Choose 1 to 40 years');
  for (const cents of [i.incomeCents, i.downCents, i.debtsCents, i.taxCents, i.heatCents, i.condoCents]) if (!Number.isSafeInteger(cents) || cents < 0) throw new RangeError('Amounts must be whole cents, zero or more');
  const month = Exact.of(12);
  const costs = Exact.of(i.taxCents + i.heatCents).plus(part(i.condoCents, r.condoShare));
  const forHousing = part(i.incomeCents, r.housingShare).over(month).minus(costs).floor();
  const forDebts = part(i.incomeCents, r.debtShare).over(month).minus(costs).minus(Exact.of(i.debtsCents)).floor();
  const room = Math.min(forHousing, forDebts);
  if (room <= 0) return null;

  const test = testRate(i.yearlyRate, r);
  const [testFactor, realFactor] = [growth(test, 2, 12), growth(i.yearlyRate, 2, 12)];
  const pay = (loan: Loan, factor: bigint): number => (loan.loanCents === 0 ? 0 : levelPayment(loan.loanCents + loan.premiumCents, factor, loan.years * 12));
  const at = (steps: number): Loan => loanFor(steps * STEP, i.downCents, i.years, i.firstOrNew, r);
  const enoughDown = (steps: number): boolean => minimumDown(steps * STEP, r) <= i.downCents;
  // Every rule gets harder as the price goes up, so the highest price that passes can be found by halving.
  const passes = (steps: number): boolean => enoughDown(steps) && pay(at(steps), testFactor) <= room;
  let [low, high] = [0, MOST_STEPS];
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (passes(middle)) low = middle;
    else high = middle;
  }
  const loan = at(low);
  return {
    priceCents: low * STEP, ...loan,
    paymentCents: pay(loan, realFactor), testPaymentCents: pay(loan, testFactor),
    testRate: String(test.times(Exact.of(100_000_000)).round() / 100_000_000),
    limit: !enoughDown(high) ? 'down' : forDebts < forHousing ? 'debts' : 'housing',
  };
}
