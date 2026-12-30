import { describe, expect, it } from 'vitest';
import {
  type Goal, type Item, type Split, addDays, addMonths, allocate, cashForecast, divideWindfall, goalFlows, monthly, monthsBetween, occurrences, perPeriod, planGoal, project, rental, rentOrBuy, startingSplit, studentWeeks, sum, summarize, yearInterest, yourYear,
} from '../src/index.ts';

const $ = (d: number): number => Math.round(d * 100);
const TODAY = '2026-12-30';
let seed = 7;
const random = (n: number): number => {
  seed = (seed * 48271) % 2147483647;
  return seed % n;
};

describe('dates and frequencies', () => {
  it('keeps the 31st at month ends without drifting', () => {
    expect(occurrences('2027-01-31', 'monthly', '2027-01-01', '2027-05-31')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
    expect(monthsBetween('2027-01-31', '2027-02-28')).toBe(1);
    expect(monthsBetween('2026-12-30', '2027-12-29')).toBe(11);
  });
  it('rejects dates that do not exist', () => { expect(() => addDays('2027-02-30', 1)).toThrow(RangeError); });
  it('turns 26 biweekly pays into a true monthly amount', () => {
    expect(monthly($(2000), 'biweekly')).toBe(433333);
    expect(monthly($(1000), 'weekly')).toBe(433333);
    expect(monthly($(2000), 'semi-monthly')).toBe($(4000));
    expect(monthly($(1200), 'yearly')).toBe($(100));
    expect(perPeriod($(52000), 'biweekly')).toBe($(2000));
  });
  it('finds the months with three biweekly pays', () => {
    expect(occurrences('2027-01-01', 'biweekly', '2027-01-01', '2027-01-31')).toEqual(['2027-01-01', '2027-01-15', '2027-01-29']);
    expect(occurrences('2027-01-01', 'semi-monthly', '2027-01-01', '2027-02-28')).toEqual(['2027-01-01', '2027-01-16', '2027-02-01', '2027-02-16']);
  });
});

describe('budget', () => {
  const item = (id: string, kind: Item['kind'], cents: number, owner: Item['owner'], more: Partial<Item> = {}): Item => ({ id, kind, name: id, category: id, cents, every: 'monthly', owner, ...more });
  it('never loses a cent when splitting', () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(1, [0, 0])).toEqual([1, 0]);
    for (let k = 0; k < 500; k += 1) {
      const total = random(1_000_000);
      expect(sum(allocate(total, [random(99) + 1, random(99), random(99)]))).toBe(total);
    }
  });
  it('splits shared costs equally, by income or by a chosen share', () => {
    const items = [item('pay-a', 'income', $(6000), 0), item('pay-b', 'income', $(3000), 1), item('rent', 'expense', $(1800), 'shared'), item('gym', 'expense', $(50), 1)];
    const people = (split: Split): number[] => summarize(items, [], 2, split, TODAY).people.map((p) => p.sharedCents);
    expect(people({ by: 'equal' })).toEqual([$(900), $(900)]);
    expect(people({ by: 'income' })).toEqual([$(1200), $(600)]);
    expect(people({ by: 'custom', firstShare: 25 })).toEqual([$(450), $(1350)]);
  });
  it('always reconciles to income, for the home and for each adult', () => {
    const every = ['weekly', 'biweekly', 'semi-monthly', 'monthly', 'quarterly', 'yearly'] as const;
    const owners = [0, 1, 'shared'] as const;
    for (let k = 0; k < 300; k += 1) {
      const items = Array.from({ length: 12 }, (_, i) => item(String(i), i % 4 === 0 ? 'income' : 'expense', random(500_000), owners[random(3)] ?? 0, { every: every[random(6)] ?? 'monthly', paused: random(8) === 0, hidden: random(5) === 0 }));
      const goals: Goal[] = [{ id: 'g', name: 'g', targetCents: random(900_000), savedCents: random(100_000), date: '2027-09-01', owner: owners[random(3)] ?? 0 }];
      for (const adults of [1, 2] as const) {
        const s = summarize(items, goals, adults, { by: (['equal', 'income'] as const)[random(2)] ?? 'equal' }, TODAY);
        expect(s.incomeCents).toBe(s.expenseCents + s.goalCents + s.leftCents);
        expect(sum(s.byCategory.map((c) => c.cents))).toBe(s.expenseCents);
        expect(sum(s.people.map((p) => p.incomeCents))).toBe(s.incomeCents);
        expect(sum(s.people.map((p) => p.leftCents))).toBe(s.leftCents);
      }
    }
  });
  it('plans a goal to arrive on time, and flags one that is late', () => {
    const goal: Goal = { id: 'trip', name: 'Trip', targetCents: $(1000), savedCents: $(100), date: '2027-09-30', owner: 'shared' };
    expect(planGoal(goal, TODAY).monthlyCents).toBe($(100)); // 900 over 9 months
    expect(planGoal({ ...goal, savedCents: $(1000) }, TODAY)).toMatchObject({ done: true, monthlyCents: 0 });
    expect(planGoal({ ...goal, date: '2026-01-01' }, TODAY)).toMatchObject({ overdue: true, monthlyCents: $(900) });
  });
  it('starts from what is left after fixed costs', () => {
    expect(startingSplit($(4000), $(2000))).toEqual({ everyday: $(1000), goals: $(600), fun: $(400), short: 0 });
    expect(startingSplit($(1000), $(1500)).short).toBe($(500));
  });
});

describe('looking ahead', () => {
  it('warns before the balance runs low', () => {
    const { lowest } = cashForecast($(500), [
      { name: 'Pay', cents: $(1000), every: 'biweekly', start: '2027-01-08' },
      { name: 'Rent', cents: -$(1600), every: 'monthly', start: '2027-01-01' },
    ], '2027-01-01', '2027-02-28');
    expect(lowest).toMatchObject({ date: '2027-01-01', balanceCents: -$(1100) });
  });
  it('grows money and removes inflation', () => {
    expect(project({ nowCents: $(1000), monthlyCents: 0, years: 2, growthLow: '0', growthHigh: '0.10', inflation: '0' })).toMatchObject([{ lowCents: $(1000), highCents: $(1100) }, {}]);
    // Interest is rounded to the cent every month, as an account does, so two years can differ by a cent or two.
    const two = project({ nowCents: $(1000), monthlyCents: 0, years: 2, growthLow: '0', growthHigh: '0.10', inflation: '0' })[1]?.highCents ?? 0;
    expect(Math.abs(two - $(1210))).toBeLessThanOrEqual(3);
    expect(project({ nowCents: $(1020), monthlyCents: 0, years: 1, growthLow: '0', growthHigh: '0', inflation: '0.02' })[0]?.lowCents).toBe($(1000));
    expect(project({ nowCents: 0, monthlyCents: $(100), years: 2, growthLow: '0', growthHigh: '0', inflation: '0', raise: '0.10' })[1]?.paidInCents).toBe($(2520));
  });
  it('compares renting with buying on the same money', () => {
    const none = { rentRaise: '0', costRaise: '0', homeGrowth: '0', savingsGrowth: '0', sellingRate: '0' };
    const r = rentOrBuy({ ...none, years: 5, rentMonthlyCents: $(1000), priceCents: $(300000), downCents: $(60000), closingCents: 0, mortgageYearsCents: Array<number>(5).fill($(12000)), balanceCents: $(200000), ownYearCents: $(3000) });
    // Renting keeps 60,000 and saves 3,000 a year. Buying keeps 300,000 - 200,000.
    expect(r).toMatchObject({ rentCents: $(75000), buyCents: $(100000), rentPaidCents: $(60000), ownPaidCents: $(135000) });
  });
  it('keeps rental cash and taxable income apart', () => {
    expect(rental({ rentMonthlyCents: $(2000), costsMonthlyCents: $(500), interestYearCents: $(9000), principalYearCents: $(10000) })).toEqual({ cashCents: -$(1000), taxableCents: $(9000) });
  });
  it('counts the interest a debt adds in a year, and only your part of a shared bill', () => {
    expect(yearInterest({ id: 'd', name: 'Card', balanceCents: $(1000), yearlyRate: '0.12', minimumCents: 0 })).toBe(12_684); // each month rounded to the cent, added by hand
    expect(yearInterest({ id: 'd', name: 'Card', balanceCents: $(100), yearlyRate: '0.12', minimumCents: $(200) })).toBe($(1));
    expect(yourYear({ id: 's', name: 'Music', category: 'subscriptions', cents: $(10), every: 'monthly', splitBy: 3 })).toBe($(40));
  });
  it('stops counting a mortgage once it is repaid', () => {
    const none = { rentRaise: '0', costRaise: '0', homeGrowth: '0', savingsGrowth: '0', sellingRate: '0' };
    const r = rentOrBuy({ ...none, years: 5, rentMonthlyCents: 0, priceCents: $(300000), downCents: 0, closingCents: 0, mortgageYearsCents: [$(12000), $(6000)], balanceCents: 0, ownYearCents: 0 });
    expect(r).toMatchObject({ rentCents: $(18000), ownPaidCents: $(18000) });
  });
  it('stops paying into a goal once it is reached', () => {
    const goal: Goal = { id: 'g', name: 'Trip', targetCents: $(250), savedCents: 0, monthlyCents: $(100), owner: 0 };
    const flows = goalFlows(goal, '2027-01-01', '2027-01-02');
    const { days } = cashForecast($(1000), flows, '2027-01-02', '2028-01-01');
    expect(days.map((d) => d.balanceCents)).toEqual([$(900), $(800), $(750)]);
    expect(goalFlows({ ...goal, paused: true }, '2027-01-01', '2027-01-02')).toEqual([]);
    expect(goalFlows({ ...goal, savedCents: $(250) }, '2027-01-01', '2027-01-02')).toEqual([]);
  });
  it('finds a weekly amount that lasts until the end of term', () => {
    const flows = [
      { name: 'Aid', cents: $(4000), every: 'once' as const, start: '2027-01-05' },
      { name: 'Rent', cents: -$(700), every: 'monthly' as const, start: '2027-01-01' },
    ];
    const plan = studentWeeks($(1500), flows, '2027-01-01', '2027-04-29');
    expect(plan).toMatchObject({ weeks: 17, runsOut: null, shortCents: 0, weeklyCents: Math.floor($(1500 + 4000 - 2800) / 17) });
    expect(studentWeeks($(1500), flows, '2027-01-01', '2027-04-29', $(300)).runsOut).not.toBeNull();
    expect(studentWeeks($(100), flows, '2027-01-01', '2027-04-29').shortCents).toBe($(600));
  });
  it('never runs out at the suggested weekly amount', () => {
    for (let k = 0; k < 200; k += 1) {
      const flows = [
        { name: 'Aid', cents: random(600_000), every: 'once' as const, start: addDays('2026-09-01', random(240)) },
        { name: 'Pay', cents: random(40_000), every: 'biweekly' as const, start: addDays('2026-09-01', random(14)) },
        { name: 'Rent', cents: -random(90_000), every: 'monthly' as const, start: '2026-09-01' },
      ];
      const balance = random(500_000);
      const { weeklyCents, shortCents } = studentWeeks(balance, flows, '2026-09-01', '2027-04-30');
      const { runsOut } = studentWeeks(balance, flows, '2026-09-01', '2027-04-30', weeklyCents);
      expect(runsOut !== null).toBe(shortCents > 0);
    }
  });
  it('divides a windfall and says when too much is planned', () => {
    expect(divideWindfall($(10000), $(1000), { debt: $(4000), fund: $(2000) })).toEqual({ leftCents: $(3000), overCents: 0 });
    expect(divideWindfall($(1000), 0, { debt: $(1500) }).overCents).toBe($(500));
  });
});
