import type { Program } from '@charles/data-schema';
import { type Answers, type Verdict, calculate, evaluate } from './rules.ts';

export type Outcome = 'likely' | 'needs-info' | 'not-eligible' | 'not-available';
export type Period = 'once' | 'week' | 'month' | 'quarter' | 'year';

export type Value =
  | { kind: 'exact'; cents: number; period: Period }
  | { kind: 'range'; minCents: number; maxCents: number; period: Period }
  /** `missing` names answers that would give an amount; empty when the program publishes none. */
  | { kind: 'unknown'; missing: string[] };

export interface Assessment {
  program: Program;
  outcome: Outcome;
  verdict: Verdict;
  value: Value;
  /** One year of payments, or the single payment. Null when it cannot be stated fairly, such as weekly benefits that end. */
  yearly: { minCents: number; maxCents: number } | null;
  confidence: 'high' | 'medium' | 'low';
}

const PER_YEAR: Record<Period, number | null> = { once: 1, week: null, month: 12, quarter: 4, year: 1 };

function valueOf(program: Program, answers: Answers): Value {
  const { amount } = program;
  if (amount.kind === 'unknown') return { kind: 'unknown', missing: [] };
  if (amount.kind === 'range') return { kind: 'range', minCents: amount.minCents, maxCents: amount.maxCents, period: amount.period };
  const result = calculate(amount.formula, answers);
  if ('missing' in result) return { kind: 'unknown', missing: result.missing };
  return { kind: 'exact', cents: Math.max(0, result.cents), period: amount.period };
}

/** Whether the program takes claims on this date. Its status and dates come from the record, never from today's clock. */
const isOpen = (p: Program, date: string): boolean =>
  (p.status === 'active' || p.status === 'upcoming') &&
  (p.effectiveFrom === null || p.effectiveFrom <= date) &&
  (p.effectiveTo === null || date <= p.effectiveTo);

/** Tax measures are claimed on a return for an earlier year, so their amounts stay right after that year ends. */
export const goesByTaxYear = (p: Program): boolean => ['deduction', 'non-refundable-credit', 'refundable-credit'].includes(p.type) && p.amountsUntil?.endsWith('-12-31') === true;
/** Whether the recorded amounts have passed the last day they are known to apply. */
export const amountsOutdated = (p: Program, date: string): boolean => p.amountsUntil !== undefined && !goesByTaxYear(p) && p.amountsUntil < date;

export function assess(program: Program, answers: Answers, date: string): Assessment {
  const verdict = evaluate(program.eligibility, answers);
  const value = valueOf(program, answers);
  // Meeting the conditions for a payment that works out to nothing is not worth a claim.
  const paysNothing = value.kind === 'exact' && value.cents === 0;
  const outcome: Outcome = !isOpen(program, date)
    ? 'not-available'
    : verdict.truth === 'false' || (verdict.truth === 'true' && paysNothing)
      ? 'not-eligible'
      : verdict.truth === 'true'
        ? 'likely'
        : 'needs-info';
  const times = value.kind === 'unknown' ? null : PER_YEAR[value.period];
  const yearly =
    value.kind === 'unknown' || times === null
      ? null
      : value.kind === 'exact'
        ? { minCents: value.cents * times, maxCents: value.cents * times }
        : { minCents: value.minCents * times, maxCents: value.maxCents * times };
  const confidence = outcome === 'needs-info' ? 'low' : amountsOutdated(program, date) ? 'low' : value.kind === 'exact' ? 'high' : 'medium';
  return { program, outcome, verdict, value, yearly, confidence };
}

/** Best value first, then programs with a deadline, then a stable order by id. */
export function rank(assessments: readonly Assessment[]): Assessment[] {
  const worth = (a: Assessment): number => (a.yearly ? (a.yearly.minCents + a.yearly.maxCents) / 2 : -1);
  return [...assessments].sort(
    (a, b) =>
      worth(b) - worth(a) ||
      Number(b.program.deadline !== null) - Number(a.program.deadline !== null) ||
      (a.program.id < b.program.id ? -1 : 1),
  );
}

/** Tax measures are already inside the refund estimate; plans and loans are not money gained. */
const COUNTED: ReadonlySet<Program['type']> = new Set(['benefit', 'grant', 'rebate']);

/** Two people in one home can each get the same program, so a household result carries its own key. */
const keyOf = (a: Assessment & { key?: string }): string => a.key ?? a.program.id;

export interface Unclaimed {
  /** Repeating payments, over a year. */
  minCents: number;
  maxCents: number;
  /** Single payments, kept apart because they do not come back next year. */
  onceMinCents: number;
  onceMaxCents: number;
  counted: string[];
  /** Likely eligible but left out of the total, and why. */
  leftOut: { id: string; because: 'no-amount' | 'in-tax-estimate' | 'not-a-gain' | 'overlaps' }[];
}

/**
 * What the household may be missing in a year. Programs that exclude or reduce each other are never added together:
 * only the most valuable of them counts. A payment already received only blocks programs that exclude it: where it lowers
 * another one, the entered income already shows that.
 */
export function unclaimedTotal(assessments: readonly (Assessment & { subject?: { adult: number; child?: number } })[], alreadyReceived: ReadonlySet<string>): Unclaimed {
  const total: Unclaimed = { minCents: 0, maxCents: 0, onceMinCents: 0, onceMaxCents: 0, counted: [], leftOut: [] };
  type One = (typeof assessments)[number];
  const taken: One[] = [];
  /** Two programs for two different people do not affect each other. */
  const apart = (a: One, b: One): boolean =>
    a.subject !== undefined && b.subject !== undefined &&
    ((a.program.assessedOn === 'person' && b.program.assessedOn === 'person' && a.subject.adult !== b.subject.adult) || (a.program.assessedOn === 'child' && b.program.assessedOn === 'child' && a.subject.child !== b.subject.child));
  const excludes = (a: One, b: One): boolean => !apart(a, b) && (a.program.excludes.includes(b.program.id) || b.program.excludes.includes(a.program.id));
  const reduces = (a: One, b: One): boolean => !apart(a, b) && (a.program.reduces.includes(b.program.id) || b.program.reduces.includes(a.program.id));
  for (const a of rank(assessments)) {
    const { program, outcome, yearly } = a;
    if (outcome !== 'likely' || alreadyReceived.has(keyOf(a))) continue;
    const leave = (because: Unclaimed['leftOut'][number]['because']): void => {
      total.leftOut.push({ id: program.id, because });
    };
    if (program.type === 'loan' || program.type === 'registered-plan') leave('not-a-gain');
    else if (!COUNTED.has(program.type)) leave('in-tax-estimate');
    else if (!yearly) leave('no-amount');
    else if (taken.some((t) => excludes(t, a) || reduces(t, a)) || assessments.some((x) => alreadyReceived.has(keyOf(x)) && excludes(x, a))) leave('overlaps');
    else {
      taken.push(a);
      total.counted.push(program.id);
      const once = 'period' in a.value && a.value.period === 'once';
      total[once ? 'onceMinCents' : 'minCents'] += yearly.minCents;
      total[once ? 'onceMaxCents' : 'maxCents'] += yearly.maxCents;
    }
  }
  return total;
}

/** Unanswered inputs, ordered by how many undecided programs each could settle. */
export function nextQuestions(assessments: readonly Assessment[]): { input: string; programs: string[] }[] {
  const byInput = new Map<string, string[]>();
  for (const { program, outcome, verdict, value } of assessments) {
    if (outcome === 'not-eligible' || outcome === 'not-available') continue;
    const names = outcome === 'needs-info' ? verdict.missing : value.kind === 'unknown' ? value.missing : [];
    for (const name of names) byInput.set(name, [...(byInput.get(name) ?? []), program.id]);
  }
  return [...byInput]
    .map(([input, programs]) => ({ input, programs }))
    .sort((a, b) => b.programs.length - a.programs.length || (a.input < b.input ? -1 : 1));
}

export interface Change {
  date: string;
  id: string;
  from: Outcome;
  to: Outcome;
}

/** Reruns eligibility on future dates, such as birthdays, and lists what changes. `answersOn` gives the household on a date. */
export function lookAhead(programs: readonly Program[], answersOn: (date: string) => Answers, today: string, dates: readonly string[]): Change[] {
  const changes: Change[] = [];
  let before = new Map(programs.map((p) => [p.id, assess(p, answersOn(today), today).outcome]));
  for (const date of [...new Set(dates)].filter((d) => d > today).sort()) {
    const answers = answersOn(date);
    const after = new Map(programs.map((p) => [p.id, assess(p, answers, date).outcome]));
    for (const [id, to] of after) {
      const from = before.get(id);
      if (from !== undefined && from !== to) changes.push({ date, id, from, to });
    }
    before = after;
  }
  return changes;
}
