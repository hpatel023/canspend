import { describe, expect, it } from 'vitest';
import { type Debt, growth, levelPayment, mortgage, payDebts, sum } from '../src/index.ts';

const $ = (d: number): number => Math.round(d * 100);

describe('mortgage', () => {
  it('matches the closed formula, worked out separately in ordinary arithmetic', () => {
    for (const [principal, rate, years, compounding] of [[300000, 0.05, 25, 2], [450000, 0.0479, 30, 2], [250000, 0.0615, 20, 12], [612345, 0.0394, 25, 2], [100000, 0.0725, 10, 12], [800000, 0.0234, 30, 2]] as const) {
      const i = (1 + rate / compounding) ** (compounding / 12) - 1;
      const n = years * 12;
      const expected = (principal * i) / (1 - (1 + i) ** -n);
      const got = mortgage({ principalCents: $(principal), yearlyRate: String(rate), years, plan: 'monthly', compounding }).paymentCents;
      expect(Math.abs(got - expected * 100)).toBeLessThan(1);
    }
  });
  it('gives the published payment for $300,000 at 5% over 25 years', () => {
    expect(mortgage({ principalCents: $(300000), yearlyRate: '0.05', years: 25, plan: 'monthly' }).paymentCents).toBe($(1744.81));
  });
  it('repays exactly what was borrowed, on time', () => {
    for (const plan of ['monthly', 'semi-monthly', 'biweekly', 'weekly'] as const) {
      const m = mortgage({ principalCents: $(400000), yearlyRate: '0.0525', years: 25, plan });
      expect(sum(m.years.map((y) => y.principalCents))).toBe($(400000));
      expect(sum(m.years.map((y) => y.interestCents))).toBe(m.totalInterestCents);
      expect(m.years).toHaveLength(25);
      expect(m.years.at(-1)?.balanceCents).toBe(0);
    }
  });
  it('ends sooner with accelerated or extra payments', () => {
    const base = { principalCents: $(400000), yearlyRate: '0.0525', years: 25 };
    const plain = mortgage({ ...base, plan: 'biweekly' });
    const fast = mortgage({ ...base, plan: 'accelerated-biweekly' });
    const extra = mortgage({ ...base, plan: 'biweekly', extraPerYearCents: $(5000) });
    expect(fast.payments).toBeLessThan(plain.payments);
    expect(extra.totalInterestCents).toBeLessThan(plain.totalInterestCents);
  });
  it('recalculates the payment at renewal', () => {
    const base = { principalCents: $(400000), yearlyRate: '0.03', years: 25, plan: 'monthly' as const, termYears: 5 };
    const same = mortgage({ ...base, renewalRate: '0.03' });
    expect(Math.abs((same.renewalPaymentCents ?? 0) - same.paymentCents)).toBeLessThanOrEqual(1);
    expect(mortgage({ ...base, renewalRate: '0.06' }).renewalPaymentCents).toBeGreaterThan(same.paymentCents);
    expect(same.balanceAtTermCents).toBeGreaterThan(0);
  });
  it('handles a rate of zero', () => {
    expect(mortgage({ principalCents: $(12000), yearlyRate: '0', years: 1, plan: 'monthly' })).toMatchObject({ paymentCents: $(1000), totalInterestCents: 0 });
    expect(levelPayment(1000, growth('0', 12, 12), 3)).toBe(334);
  });
});

describe('debts', () => {
  const debts: Debt[] = [
    { id: 'card', name: 'Card', balanceCents: $(5000), yearlyRate: '0.1999', minimumCents: $(150) },
    { id: 'car', name: 'Car', balanceCents: $(12000), yearlyRate: '0.0699', minimumCents: $(300) },
    { id: 'store', name: 'Store', balanceCents: $(800), yearlyRate: '0.1', minimumCents: $(40) },
  ];
  it('costs least when the highest rate goes first, and clears one sooner when the smallest does', () => {
    const rate = payDebts(debts, $(200), 'highest-rate');
    const small = payDebts(debts, $(200), 'smallest-balance');
    if (!rate || !small) throw new Error('should finish');
    expect(rate.totalInterestCents).toBeLessThanOrEqual(small.totalInterestCents);
    expect(small.cleared[0]?.id).toBe('store');
    expect((small.cleared[0]?.month ?? 99)).toBeLessThan(rate.cleared.find((c) => c.id === 'store')?.month ?? 0);
  });
  it('works out a simple case by hand', () => {
    // 1% a month on 1,000: owe 1,010, pay 505, owe 505 + 5.05, pay 505, then 5.10 is left with 5 cents of interest.
    expect(payDebts([{ id: 'x', name: 'x', balanceCents: $(1000), yearlyRate: '0.12', minimumCents: $(505) }], 0, 'highest-rate')).toEqual({ months: 3, totalInterestCents: 1000 + 505 + 5, cleared: [{ id: 'x', month: 3 }] });
  });
  it('says so when the payments never clear the debt', () => {
    expect(payDebts([{ id: 'x', name: 'x', balanceCents: $(1000), yearlyRate: '0.24', minimumCents: $(20) }], 0, 'highest-rate')).toBeNull();
  });
});
