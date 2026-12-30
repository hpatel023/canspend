import { Exact } from '@charles/tax-engine';
import { addDays, addMonths, daysBetween } from './dates.ts';
import { growth, grow } from './loans.ts';
import { type Goal, planGoal } from './budget.ts';
import { type Frequency, occurrences, sum } from './money.ts';

export interface Flow {
  name: string;
  /** Positive comes in, negative goes out. */
  cents: number;
  every: Frequency | 'once';
  start: string;
  end?: string;
}
export interface CashDay {
  date: string;
  balanceCents: number;
  events: { name: string; cents: number }[];
}
/** The balance after each day with a payment, for the next months. */
export function cashForecast(balanceCents: number, flows: readonly Flow[], from: string, to: string): { days: CashDay[]; lowest: CashDay | null } {
  const byDate = new Map<string, CashDay['events']>();
  for (const f of flows) {
    const last = f.end !== undefined && f.end < to ? f.end : to;
    const dates = f.every === 'once' ? [f.start].filter((d) => d >= from && d <= last) : occurrences(f.start, f.every, from, last);
    for (const d of dates) byDate.set(d, [...(byDate.get(d) ?? []), { name: f.name, cents: f.cents }]);
  }
  let balance = balanceCents;
  const days = [...byDate].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, events]) => {
    balance += sum(events.map((e) => e.cents));
    return { date, balanceCents: balance, events };
  });
  return { days, lowest: days.reduce<CashDay | null>((low, d) => (low === null || d.balanceCents < low.balanceCents ? d : low), null) };
}

/** Money moved to a goal each month from `start`, until the target is reached. The last payment is only what is missing. */
export function goalFlows(goal: Goal, today: string, start: string): Flow[] {
  const { monthlyCents } = planGoal(goal, today);
  if (goal.paused || monthlyCents <= 0) return [];
  const missing = goal.targetCents - goal.savedCents;
  const full = Math.floor(missing / monthlyCents);
  const rest = missing - full * monthlyCents;
  return [
    ...(full > 0 ? [{ name: goal.name, cents: -monthlyCents, every: 'monthly' as const, start, end: addMonths(start, full - 1) }] : []),
    ...(rest > 0 ? [{ name: goal.name, cents: -rest, every: 'once' as const, start: addMonths(start, full) }] : []),
  ];
}

export interface ProjectionInput {
  nowCents: number;
  monthlyCents: number;
  years: number;
  /** Yearly rates the user chose, as decimal strings. */
  growthLow: string;
  growthHigh: string;
  inflation: string;
  /** Yearly raise of the monthly amount. */
  raise?: string;
}
export interface ProjectionYear {
  year: number;
  /** In today's dollars. */
  lowCents: number;
  highCents: number;
  paidInCents: number;
}
/** A range, never one number, in today's dollars. Payments are made at the end of each month. */
export function project({ nowCents, monthlyCents, years, growthLow, growthHigh, inflation, raise = '0' }: ProjectionInput): ProjectionYear[] {
  if (years < 1 || years > 80) throw new RangeError('Choose 1 to 80 years');
  const prices = growth(inflation, 1, 1);
  const run = (rate: string): number[] => {
    const month = growth(rate, 1, 12);
    let [balance, paid] = [nowCents, monthlyCents];
    return Array.from({ length: years }, () => {
      for (let m = 0; m < 12; m += 1) balance = grow(balance, month) + paid;
      paid = Exact.of(paid).times(Exact.of(1).plus(Exact.rate(raise))).round();
      return balance;
    });
  };
  const today = (cents: number, year: number): number => {
    // Dividing by the growth of prices: grow $1,000,000,000 and scale, to keep whole-number arithmetic.
    const unit = 1_000_000_000;
    return Exact.of(cents).times(Exact.of(unit)).over(Exact.of(grow(unit, prices, year))).round();
  };
  const [low, high] = [run(growthLow), run(growthHigh)];
  let [paidIn, paid] = [nowCents, monthlyCents];
  return low.map((l, i) => {
    paidIn += paid * 12;
    paid = Exact.of(paid).times(Exact.of(1).plus(Exact.rate(raise))).round();
    return { year: i + 1, lowCents: today(l, i + 1), highCents: today(high[i] ?? l, i + 1), paidInCents: paidIn };
  });
}

export interface RentOrBuyInput {
  years: number;
  rentMonthlyCents: number;
  rentRaise: string;
  priceCents: number;
  downCents: number;
  closingCents: number;
  /** Mortgage payments in each year, with extra payments. Years after the last one cost nothing. */
  mortgageYearsCents: readonly number[];
  /** Mortgage left at the end. */
  balanceCents: number;
  /** Property tax, insurance, repairs and condo fees for one year. */
  ownYearCents: number;
  costRaise: string;
  homeGrowth: string;
  /** Growth of the down payment if it were kept instead. */
  savingsGrowth: string;
  sellingRate: string;
}
/** Money each choice leaves after the years, assuming the cheaper one's yearly difference is saved. */
export function rentOrBuy(i: RentOrBuyInput): { rentCents: number; buyCents: number; rentPaidCents: number; ownPaidCents: number } {
  const [save, home, rentUp, costUp] = [i.savingsGrowth, i.homeGrowth, i.rentRaise, i.costRaise].map((r) => growth(r, 1, 1)) as [bigint, bigint, bigint, bigint];
  let [renter, owner, rent, own] = [i.downCents + i.closingCents, 0, i.rentMonthlyCents * 12, i.ownYearCents];
  let [rentPaid, ownPaid] = [0, i.downCents + i.closingCents];
  for (let y = 0; y < i.years; y += 1) {
    const ownCost = (i.mortgageYearsCents[y] ?? 0) + own;
    [renter, owner] = [grow(renter, save) + Math.max(0, ownCost - rent), grow(owner, save) + Math.max(0, rent - ownCost)];
    rentPaid += rent;
    ownPaid += ownCost;
    [rent, own] = [grow(rent, rentUp), grow(own, costUp)];
  }
  const sale = grow(i.priceCents, home, i.years);
  return { rentCents: renter, buyCents: owner + sale - Exact.of(sale).times(Exact.rate(i.sellingRate)).round() - i.balanceCents, rentPaidCents: rentPaid, ownPaidCents: ownPaid };
}

export interface StudentPlan {
  /** What can be spent each week without running out before the end. */
  weeklyCents: number;
  weeks: number;
  /** The first date the plan runs out if spending goes on as now. Null when it lasts. */
  runsOut: string | null;
  /** Money needed before any more arrives. */
  shortCents: number;
}
/** Spreads lump sums, such as aid and summer earnings, over the school year. Fixed bills come first. */
export function studentWeeks(balanceCents: number, flows: readonly Flow[], from: string, to: string, spendingWeekCents: number | null = null): StudentPlan {
  const weeks = Math.max(1, Math.ceil((daysBetween(from, to) + 1) / 7));
  const { days } = cashForecast(balanceCents, flows, from, to);
  const start: CashDay = { date: from, balanceCents, events: [] };
  const balanceOn = (date: string): number => [start, ...days].filter((d) => d.date <= date).at(-1)?.balanceCents ?? balanceCents;
  // Weekly spending must fit under the balance at the end of every week, not only the last one.
  let weekly = Number.MAX_SAFE_INTEGER;
  let short = 0;
  let runsOut: string | null = null;
  for (let w = 1; w <= weeks; w += 1) {
    const end = addDays(from, w * 7 - 1);
    const lowest = Math.min(balanceOn(end < to ? end : to), ...days.filter((d) => d.date >= addDays(end, -6) && d.date <= end).map((d) => d.balanceCents));
    weekly = Math.min(weekly, Math.floor(Math.max(0, lowest) / w));
    short = Math.max(short, -lowest);
    if (runsOut === null && lowest - (spendingWeekCents ?? 0) * w < 0) runsOut = addDays(from, (w - 1) * 7);
  }
  return { weeklyCents: weekly, weeks, runsOut, shortCents: short };
}

/** Divides one-time money in the order the user sees: tax first, then the parts they chose. */
export function divideWindfall(totalCents: number, taxCents: number, parts: Readonly<Record<string, number>>): { leftCents: number; overCents: number } {
  const used = taxCents + sum(Object.values(parts));
  return { leftCents: Math.max(0, totalCents - used), overCents: Math.max(0, used - totalCents) };
}

export interface Rental {
  rentMonthlyCents: number;
  /** Property tax, insurance, repairs, fees and utilities each month. */
  costsMonthlyCents: number;
  /** Mortgage payments over a year, split as on the lender's statement. */
  interestYearCents: number;
  principalYearCents: number;
}
/** Money left in a year, and the income to report. Principal is paid but cannot be deducted (CRA guide T4036, checked 2026-12-30). */
export function rental(r: Rental): { cashCents: number; taxableCents: number } {
  const taxableCents = (r.rentMonthlyCents - r.costsMonthlyCents) * 12 - r.interestYearCents;
  return { cashCents: taxableCents - r.principalYearCents, taxableCents };
}

/** Whether a dated amount belongs to the next 12 months. */
export const withinYear = (date: string, today: string): boolean => date >= today && date <= addMonths(today, 12);
