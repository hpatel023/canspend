import { type Frequency, allocate, monthly, sum } from './money.ts';
import { monthsBetween } from './dates.ts';

/** Whose it is: the first adult, the second, or both. */
export type Owner = 0 | 1 | 'shared';
export type Split = { by: 'equal' } | { by: 'income' } | { by: 'custom'; firstShare: number };

export interface Item {
  id: string;
  kind: 'income' | 'expense';
  name: string;
  category: string;
  cents: number;
  every: Frequency;
  owner: Owner;
  /** Hidden items still count. Paused ones do not. */
  hidden?: boolean;
  paused?: boolean;
  /** The next payday or due date, for cash forecasts. */
  nextDate?: string;
}
export interface Goal {
  id: string;
  name: string;
  targetCents: number;
  savedCents: number;
  /** Left out: no date, so `monthlyCents` is what the user chose. */
  date?: string;
  monthlyCents?: number;
  owner: Owner;
  paused?: boolean;
  /** Hidden goals still count. */
  hidden?: boolean;
}

export interface GoalPlan {
  goal: Goal;
  monthlyCents: number;
  done: boolean;
  /** The date has passed and money is still missing. */
  overdue: boolean;
}

/** The monthly amount that reaches a goal on its date. The last cent is rounded up so the goal is never missed. */
export function planGoal(goal: Goal, today: string): GoalPlan {
  const missing = Math.max(0, goal.targetCents - goal.savedCents);
  if (missing === 0) return { goal, monthlyCents: 0, done: true, overdue: false };
  if (goal.date === undefined) return { goal, monthlyCents: Math.min(missing, goal.monthlyCents ?? 0), done: false, overdue: false };
  const overdue = goal.date <= today;
  const months = overdue ? 1 : Math.max(1, monthsBetween(today, goal.date));
  return { goal, monthlyCents: Math.ceil(missing / months), done: false, overdue };
}

export interface Summary {
  incomeCents: number;
  expenseCents: number;
  goalCents: number;
  /** Income less expenses and goals. Negative means more is planned than comes in. */
  leftCents: number;
  byCategory: { category: string; cents: number }[];
  goals: GoalPlan[];
  /** What each adult earns, pays and has left. One entry for a budget of one. */
  people: { incomeCents: number; ownCents: number; sharedCents: number; goalCents: number; leftCents: number }[];
}

function shares(split: Split, incomes: readonly number[]): number[] {
  if (split.by === 'income') return [...incomes];
  if (split.by === 'custom') {
    const first = Math.min(100, Math.max(0, split.firstShare));
    return [first, 100 - first];
  }
  return incomes.map(() => 1);
}

/** The month's budget. Income always equals expenses plus goals plus what is left, for the home and for each adult. */
export function summarize(items: readonly Item[], goals: readonly Goal[], adults: 1 | 2, split: Split, today: string): Summary {
  const active = items.filter((i) => !i.paused);
  const month = (i: Item): number => monthly(i.cents, i.every);
  const of = (kind: Item['kind']): Item[] => active.filter((i) => i.kind === kind);
  const plans = goals.filter((g) => !g.paused).map((g) => planGoal(g, today));
  const indexes = Array.from({ length: adults }, (_, i) => i);
  const divide = (cents: number, weights: readonly number[]): number[] => (adults === 1 ? [cents] : allocate(cents, weights));
  const own = (rows: readonly { owner: Owner; cents: number }[], i: number): number => sum(rows.filter((r) => (adults === 1 ? true : r.owner === i)).map((r) => r.cents));
  const both = (rows: readonly { owner: Owner; cents: number }[]): number => (adults === 1 ? 0 : sum(rows.filter((r) => r.owner === 'shared').map((r) => r.cents)));

  const incomeRows = of('income').map((i) => ({ owner: i.owner, cents: month(i) }));
  const expenseRows = of('expense').map((i) => ({ owner: i.owner, cents: month(i) }));
  const goalRows = plans.map((p) => ({ owner: p.goal.owner, cents: p.monthlyCents }));
  // Income received together, such as rent, is split equally.
  const togetherIncome = divide(both(incomeRows), indexes.map(() => 1));
  const incomes = indexes.map((i) => own(incomeRows, i) + (togetherIncome[i] ?? 0));
  const weights = shares(split, incomes);
  const togetherExpense = divide(both(expenseRows), weights);
  const togetherGoals = divide(both(goalRows), weights);
  const people = indexes.map((i) => {
    const incomeCents = incomes[i] ?? 0;
    const ownCents = own(expenseRows, i);
    const sharedCents = adults === 1 ? 0 : (togetherExpense[i] ?? 0);
    const goalCents = own(goalRows, i) + (adults === 1 ? 0 : (togetherGoals[i] ?? 0));
    return { incomeCents, ownCents, sharedCents, goalCents, leftCents: incomeCents - ownCents - sharedCents - goalCents };
  });
  const categories = new Map<string, number>();
  for (const i of of('expense')) categories.set(i.category, (categories.get(i.category) ?? 0) + month(i));
  const incomeCents = sum(incomeRows.map((r) => r.cents));
  const expenseCents = sum(expenseRows.map((r) => r.cents));
  const goalCents = sum(goalRows.map((r) => r.cents));
  return {
    incomeCents, expenseCents, goalCents, leftCents: incomeCents - expenseCents - goalCents,
    byCategory: [...categories].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents || (a.category < b.category ? -1 : 1)),
    goals: plans, people,
  };
}

/** Months a goal takes if only this much can be set aside. Null when nothing can. */
export const monthsToGoal = (goal: Goal, monthlyCents: number): number | null =>
  monthlyCents <= 0 ? null : Math.ceil(Math.max(0, goal.targetCents - goal.savedCents) / monthlyCents);

/** A starting point after fixed costs: half for everyday spending, 30% for goals, 20% for fun. A product choice, not advice. */
export function startingSplit(monthlyIncome: number, fixedCosts: number): { everyday: number; goals: number; fun: number; short: number } {
  const free = monthlyIncome - fixedCosts;
  if (free <= 0) return { everyday: 0, goals: 0, fun: 0, short: -free };
  const [everyday = 0, goals = 0, fun = 0] = allocate(free, [50, 30, 20]);
  return { everyday, goals, fun, short: 0 };
}
