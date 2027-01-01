import { readFileSync } from 'node:fs';
import { Planning } from '@charles/data-schema';
import { describe, expect, test } from 'vitest';
import { type AffordInput, affordable, catchUpMonths, growth, levelPayment, loanFor, minimumDown, pensionAt, pensionTotal } from '../src/index.ts';

const { mortgage: rules, pension } = Planning.parse(JSON.parse(readFileSync(new URL('../../../data/planning.json', import.meta.url), 'utf8')));

describe('down payment and insurance, against official examples', () => {
  // canada.ca, "How much you need for a down payment", and CMHC Purchase, read 2026-12-31.
  test.each([[400_000, 20_000], [500_000, 25_000], [600_000, 35_000], [760_000, 51_000], [1_500_000, 300_000]])('a home of %i dollars needs %i', (price, down) => {
    expect(minimumDown(price * 100, rules)).toBe(down * 100);
  });
  test.each([[20_000, 15_200], [40_000, 11_160], [80_000, 0]])('%i dollars down on a 400,000 home adds a premium of %i', (down, premium) => {
    expect(loanFor(400_000_00, down * 100, 25, false, rules).premiumCents).toBe(premium * 100);
  });
  test.each([[20_000, 643_649], [40_000, 625_712], [80_000, 584_979]])('%i dollars down on a 400,000 home at 4%% costs %i in all', (down, total) => {
    const loan = loanFor(400_000_00, down * 100, 25, false, rules);
    const cents = levelPayment(loan.loanCents + loan.premiumCents, growth('0.04', 2, 12), 300) * 300 + down * 100;
    // A lender rounds each payment to the cent and the official table rounds only the total: up to half a cent 300 times, plus half a dollar.
    expect(Math.abs(cents / 100 - total)).toBeLessThanOrEqual(300 * 0.005 + 0.5);
  });
  test('an insured loan is cut to 25 years, or 30 for a first or new home with its own premium', () => {
    expect(loanFor(400_000_00, 20_000_00, 30, false, rules)).toMatchObject({ years: 25, premiumCents: 15_200_00 });
    expect(loanFor(400_000_00, 20_000_00, 30, true, rules)).toMatchObject({ years: 30, premiumCents: 15_960_00 });
    expect(loanFor(400_000_00, 20_000_00, 25, true, rules)).toMatchObject({ years: 25, premiumCents: 15_200_00 });
    expect(loanFor(400_000_00, 80_000_00, 30, false, rules)).toMatchObject({ years: 30, premiumCents: 0 });
  });
});

const input: AffordInput = { incomeCents: 120_000_00, downCents: 100_000_00, debtsCents: 0, taxCents: 400_00, heatCents: 150_00, condoCents: 0, yearlyRate: '0.045', years: 25, firstOrNew: false };
const get = (change: Partial<AffordInput> = {}) => affordable({ ...input, ...change }, rules);

describe('the highest price that passes the lending rules', () => {
  test('uses all the room, and the next step up would not pass', () => {
    const a = get();
    if (!a) throw new Error('expected a price');
    const room = Math.floor((120_000_00 * 39) / 100 / 12) - 550_00;
    expect(a).toMatchObject({ testRate: '0.065', limit: 'housing', years: 25 });
    expect(a.testPaymentCents).toBeLessThanOrEqual(room);
    const next = loanFor(a.priceCents + 100_00, 100_000_00, 25, false, rules);
    expect(levelPayment(next.loanCents + next.premiumCents, growth('0.065', 2, 12), 300)).toBeGreaterThan(room);
    expect(a.paymentCents).toBeLessThan(a.testPaymentCents);
  });
  test('the stress test never goes under its floor', () => {
    expect(get({ yearlyRate: '0.02' })?.testRate).toBe('0.0525');
    expect(get({ yearlyRate: '0.0325' })?.testRate).toBe('0.0525');
  });
  test('says when debts or the down payment set the limit', () => {
    expect(get({ debtsCents: 1_500_00 })?.limit).toBe('debts');
    expect(get({ downCents: 20_000_00 })).toMatchObject({ limit: 'down', priceCents: 400_000_00 });
  });
  test('counts half of condo fees', () => {
    expect(get({ condoCents: 500_00 })?.priceCents).toBe(get({ heatCents: 400_00 })?.priceCents);
  });
  test('more income, savings or time never lowers the price; more debt never raises it', () => {
    const price = (change: Partial<AffordInput>): number => get(change)?.priceCents ?? 0;
    const rises = (list: number[]): void => { expect(list).toEqual([...list].sort((a, b) => a - b)); };
    rises([30, 60, 90, 150, 300, 600].map((k) => price({ incomeCents: k * 100_000 })));
    rises([5, 20, 50, 100, 200, 400].map((k) => price({ downCents: k * 100_000 })));
    rises([10, 15, 20, 25, 30].map((years) => price({ years })));
    rises([3_000, 2_000, 1_000, 500, 0].map((d) => price({ debtsCents: d * 100 })));
  });
  test('has no answer when costs take all the room, and refuses bad numbers', () => {
    expect(get({ incomeCents: 10_000_00, taxCents: 1_000_00 })).toBeNull();
    expect(get({ incomeCents: 0 })).toBeNull();
    expect(() => get({ years: 0 })).toThrow(RangeError);
    expect(() => get({ downCents: -1 })).toThrow(RangeError);
  });
});

describe('when to start a public pension', () => {
  test('matches the official OAS table for January to March 2027', () => {
    expect([65, 66, 67, 68, 69, 70].map((age) => pensionAt(765_55, age, pension.oas))).toEqual([765_55, 820_67, 875_79, 930_91, 986_03, 1_041_15]);
  });
  test('CPP is 36% less at 60 and 42% more at 70', () => {
    expect([60, 65, 70].map((age) => pensionAt(1_000_00, age, pension.cpp))).toEqual([640_00, 1_000_00, 1_420_00]);
  });
  test('refuses ages outside the rules', () => {
    expect(() => pensionAt(1, 59, pension.cpp)).toThrow(RangeError);
    expect(() => pensionAt(1, 64, pension.oas)).toThrow(RangeError);
    expect(() => pensionAt(1, 71, pension.oas)).toThrow(RangeError);
  });
  test('the later start catches up in the month the totals cross', () => {
    const [early, late] = [{ age: 60, cents: 640_00 }, { age: 65, cents: 1_000_00 }];
    const at = catchUpMonths(early, late);
    if (at === null) throw new Error('expected an age');
    const total = (p: typeof early, months: number): number => (months - p.age * 12) * p.cents;
    expect(total(late, at)).toBeGreaterThanOrEqual(total(early, at));
    expect(total(late, at - 1)).toBeLessThan(total(early, at - 1));
    expect(Math.floor(at / 12)).toBe(73);
    expect(catchUpMonths(early, { age: 65, cents: 640_00 })).toBeNull();
  });
  test('nothing is received before the start', () => {
    expect(pensionTotal(1_000_00, 70, 65)).toBe(0);
    expect(pensionTotal(1_000_00, 65, 85)).toBe(240_000_00);
  });
});
