import { Exact } from '@charles/tax-engine';
import { FREQUENCIES, type Frequency } from './money.ts';

/** Growth factors need roots, so they use 40-digit whole-number arithmetic instead of floating point. */
const ONE = 10n ** 40n;
const mul = (a: bigint, b: bigint): bigint => (a * b + ONE / 2n) / ONE;
function power(base: bigint, times: number): bigint {
  let [out, b, n] = [ONE, base, times];
  while (n > 0) {
    if (n % 2 === 1) out = mul(out, b);
    b = mul(b, b);
    n = Math.floor(n / 2);
  }
  return out;
}
/** The n-th root of a number at or above one, by bisection. */
function root(value: bigint, n: number): bigint {
  if (n === 1) return value;
  let [low, high] = [ONE, value];
  while (high - low > 1n) {
    const mid = (low + high) / 2n;
    if (power(mid, n) > value) high = mid;
    else low = mid;
  }
  return low;
}
const fixed = (rate: Exact): bigint => (rate.n * ONE) / rate.d;
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Growth of one dollar over one period, for a yearly rate such as "0.0525" compounded `compounding` times a year. */
export function growth(yearlyRate: string | Exact, compounding: number, periodsPerYear: number): bigint {
  const base = ONE + fixed(typeof yearlyRate === 'string' ? Exact.rate(yearlyRate) : yearlyRate) / BigInt(compounding);
  const shared = gcd(compounding, periodsPerYear);
  return root(power(base, compounding / shared), periodsPerYear / shared);
}
export const grow = (cents: number, factor: bigint, periods = 1): number => {
  const f = power(factor, periods);
  const size = (BigInt(Math.abs(cents)) * f + ONE / 2n) / ONE;
  return cents < 0 ? -Number(size) : Number(size);
};
const interestOn = (cents: number, factor: bigint): number => grow(cents, factor) - cents;

export type PaymentPlan = 'monthly' | 'semi-monthly' | 'biweekly' | 'weekly' | 'accelerated-biweekly' | 'accelerated-weekly';
export interface MortgageInput {
  principalCents: number;
  yearlyRate: string;
  years: number;
  plan: PaymentPlan;
  /** Fixed-rate mortgages in Canada normally compound twice a year; some variable ones monthly. */
  compounding?: 2 | 12;
  extraPerPaymentCents?: number;
  /** Paid once a year, with the last payment of each year. */
  extraPerYearCents?: number;
  /** Length of the first term, and the rate after it. */
  termYears?: number;
  renewalRate?: string;
}
export interface YearLine {
  year: number;
  interestCents: number;
  principalCents: number;
  balanceCents: number;
}
export interface MortgageResult {
  paymentCents: number;
  renewalPaymentCents: number | null;
  payments: number;
  totalInterestCents: number;
  balanceAtTermCents: number | null;
  years: YearLine[];
}
const EVERY: Record<PaymentPlan, Frequency> = {
  monthly: 'monthly', 'semi-monthly': 'semi-monthly', biweekly: 'biweekly', weekly: 'weekly', 'accelerated-biweekly': 'biweekly', 'accelerated-weekly': 'weekly',
};

/** The level payment that clears a loan in a number of periods, rounded to the cent. */
export function levelPayment(cents: number, factor: bigint, periods: number): number {
  if (periods < 1) throw new RangeError('At least one payment is needed');
  if (factor === ONE) return Math.ceil(cents / periods);
  const all = power(factor, periods);
  const top = BigInt(cents) * (factor - ONE) * all;
  const bottom = ONE * (all - ONE);
  return Number((2n * top + bottom) / (2n * bottom));
}

function paymentFor(cents: number, rate: string, compounding: number, years: number, plan: PaymentPlan): number {
  // Accelerated plans pay half (or a quarter) of the monthly payment, which adds up to one extra month a year.
  if (plan === 'accelerated-biweekly' || plan === 'accelerated-weekly') {
    const month = levelPayment(cents, growth(rate, compounding, 12), Math.round(years * 12));
    return Exact.of(month).over(Exact.of(plan === 'accelerated-weekly' ? 4 : 2)).round();
  }
  const perYear = FREQUENCIES[EVERY[plan]];
  return levelPayment(cents, growth(rate, compounding, perYear), Math.round(years * perYear));
}

export function mortgage(input: MortgageInput): MortgageResult {
  const { principalCents, yearlyRate, years, plan, compounding = 2, extraPerPaymentCents = 0, extraPerYearCents = 0, termYears, renewalRate } = input;
  if (principalCents <= 0 || years <= 0 || years > 40) throw new RangeError('Enter an amount and 1 to 40 years');
  const perYear = FREQUENCIES[EVERY[plan]];
  let factor = growth(yearlyRate, compounding, perYear);
  const paymentCents = paymentFor(principalCents, yearlyRate, compounding, years, plan);
  const termEnd = termYears === undefined ? null : termYears * perYear;
  let payment = paymentCents;
  let renewalPaymentCents: number | null = null;
  let balanceAtTermCents: number | null = null;
  let balance = principalCents;
  let total = 0;
  let count = 0;
  const lines: YearLine[] = [];
  let line = { interestCents: 0, principalCents: 0 };
  while (balance > 0 && count < years * perYear + perYear) {
    const interest = interestOn(balance, factor);
    count += 1;
    const lastOfYear = count % perYear === 0;
    const wanted = payment + extraPerPaymentCents + (lastOfYear ? extraPerYearCents : 0);
    // Rounding can leave a few cents on the final scheduled payment.
    const isLast = count >= years * perYear;
    const principal = isLast ? balance : Math.min(balance, wanted - interest);
    if (principal <= 0) throw new RangeError('The payment does not cover the interest');
    balance -= principal;
    total += interest;
    line = { interestCents: line.interestCents + interest, principalCents: line.principalCents + principal };
    if (lastOfYear || balance === 0) {
      lines.push({ year: Math.ceil(count / perYear), ...line, balanceCents: balance });
      line = { interestCents: 0, principalCents: 0 };
    }
    if (count === termEnd) {
      balanceAtTermCents = balance;
      if (renewalRate !== undefined && balance > 0 && termYears !== undefined && termYears < years) {
        factor = growth(renewalRate, compounding, perYear);
        payment = paymentFor(balance, renewalRate, compounding, years - termYears, plan);
        renewalPaymentCents = payment;
      }
    }
  }
  return { paymentCents, renewalPaymentCents, payments: count, totalInterestCents: total, balanceAtTermCents, years: lines };
}

export interface Debt {
  id: string;
  name: string;
  balanceCents: number;
  /** Yearly rate, compounded monthly here. */
  yearlyRate: string;
  minimumCents: number;
  /** Hidden debts still count. */
  hidden?: boolean;
}
/** Interest a debt adds over the next year if only the minimum is paid. */
export function yearInterest(debt: Debt): number {
  const factor = growth(debt.yearlyRate, 12, 12);
  let [left, total] = [debt.balanceCents, 0];
  for (let month = 0; month < 12 && left > 0; month += 1) {
    const cost = interestOn(left, factor);
    total += cost;
    left = Math.max(0, left + cost - debt.minimumCents);
  }
  return total;
}
export type DebtOrder = 'highest-rate' | 'smallest-balance';
export interface DebtPlan {
  months: number;
  totalInterestCents: number;
  /** Month in which each debt is gone, in the order paid. */
  cleared: { id: string; month: number }[];
}

/** Pays every minimum, then puts the rest on one debt at a time. Null when the payments never clear the debts. */
export function payDebts(debts: readonly Debt[], extraCents: number, order: DebtOrder): DebtPlan | null {
  const list = debts.filter((d) => d.balanceCents > 0).map((d) => ({ ...d, left: d.balanceCents, factor: growth(d.yearlyRate, 12, 12) }));
  const budget = list.reduce((t, d) => t + d.minimumCents, 0) + extraCents;
  const cleared: DebtPlan['cleared'] = [];
  let interest = 0;
  for (let month = 1; month <= 600; month += 1) {
    if (list.every((d) => d.left === 0)) return { months: month - 1, totalInterestCents: interest, cleared };
    for (const d of list) {
      const cost = interestOn(d.left, d.factor);
      interest += cost;
      d.left += cost;
    }
    // A cleared debt's minimum moves on to the next one, so the monthly total stays the same.
    let money = budget;
    for (const d of list) {
      const paid = Math.min(d.left, d.minimumCents, money);
      d.left -= paid;
      money -= paid;
    }
    const queue = list.filter((d) => d.left > 0).sort((a, b) => {
      const rate = Number(b.factor > a.factor) - Number(b.factor < a.factor);
      return order === 'highest-rate' ? rate || a.left - b.left : a.left - b.left || rate;
    });
    for (const d of queue) {
      const paid = Math.min(d.left, money);
      d.left -= paid;
      money -= paid;
    }
    for (const d of list) if (d.left === 0 && !cleared.some((c) => c.id === d.id)) cleared.push({ id: d.id, month });
  }
  return null;
}
