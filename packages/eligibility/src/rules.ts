import { type Formula, type Rule, inputsUsed } from '@charles/data-schema';
import { Exact } from '@charles/tax-engine';

/** Money is whole cents; dates are YYYY-MM-DD text. A missing key means "not answered yet". */
export type Answer = boolean | number | string;
export type Answers = Readonly<Record<string, Answer | undefined>>;
export type Truth = 'true' | 'false' | 'unknown';
export type Condition = Extract<Rule, { input: string }>;

export interface Verdict {
  truth: Truth;
  /** The conditions that decided it: those met when true, those not met when false. */
  because: { condition: Condition; met: boolean }[];
  /** Unanswered inputs that could still change it. */
  missing: string[];
  /** Decisions an official makes case by case. */
  discretionary: string[];
}

const plain = (value: Answer | { cents: number }): Answer => (typeof value === 'object' ? value.cents : value);

function holds(condition: Condition, answer: Answer): boolean {
  if (condition.is === 'in') return condition.value.some((v) => plain(v) === answer);
  const limit = plain(condition.value);
  if (typeof limit !== typeof answer) throw new TypeError(`"${condition.input}" expects a ${typeof limit}, got a ${typeof answer}`);
  switch (condition.is) {
    case 'eq': return answer === limit;
    case 'neq': return answer !== limit;
    case 'lt': return answer < limit;
    case 'lte': return answer <= limit;
    case 'gt': return answer > limit;
    case 'gte': return answer >= limit;
  }
}

const flip = (truth: Truth): Truth => (truth === 'unknown' ? 'unknown' : truth === 'true' ? 'false' : 'true');
const unique = (items: string[]): string[] => [...new Set(items)];

export function evaluate(rule: Rule, answers: Answers): Verdict {
  if ('discretionary' in rule) return { truth: 'unknown', because: [], missing: [], discretionary: [rule.discretionary.en] };
  if ('input' in rule) {
    const answer = answers[rule.input];
    if (answer === undefined) return { truth: 'unknown', because: [], missing: [rule.input], discretionary: [] };
    const met = holds(rule, answer);
    return { truth: met ? 'true' : 'false', because: [{ condition: rule, met }], missing: [], discretionary: [] };
  }
  if ('not' in rule) {
    const inner = evaluate(rule.not, answers);
    return { ...inner, truth: flip(inner.truth) };
  }
  // "all" is settled by one false part, "any" by one true part.
  const parts = ('all' in rule ? rule.all : rule.any).map((r) => evaluate(r, answers));
  const settles: Truth = 'all' in rule ? 'false' : 'true';
  const settled = parts.filter((p) => p.truth === settles);
  const open = parts.filter((p) => p.truth === 'unknown');
  const truth = settled.length > 0 ? settles : open.length > 0 ? 'unknown' : flip(settles);
  const deciding = truth === 'unknown' ? open : truth === settles ? settled : parts;
  return {
    truth,
    because: truth === 'unknown' ? [] : deciding.flatMap((p) => p.because),
    missing: truth === 'unknown' ? unique(deciding.flatMap((p) => p.missing)) : [],
    discretionary: truth === 'unknown' ? unique(deciding.flatMap((p) => p.discretionary)) : [],
  };
}

/** One line of working, such as "$7,000 × 2 = $14,000". Amounts are rounded for showing only. */
export type Working =
  | { op: 'add' | 'subtract'; parts: number[]; cents: number }
  | { op: 'smallest' | 'largest'; parts: number[]; cents: number }
  | { op: 'rate'; of: number; rate: string; cents: number }
  | { op: 'count'; of: number; input: string; count: number; cents: number }
  | { op: 'bands'; of: number; size: number; each: number; cents: number }
  | { op: 'half'; of: number; cents: number };
export interface Explanation {
  /** The answers that were used. `money` says that a number is cents. */
  used: { input: string; value: Answer; money: boolean }[];
  steps: Working[];
}

/** The amount for every full band. Below zero there are none. */
const inBands = (of: Exact, size: number, each: number): number => Math.floor(Math.max(0, of.round()) / size) * each;

/** The working behind an amount: only the parts of the formula that applied. Null while an answer is missing. */
export function explain(formula: Formula, answers: Answers): Explanation | null {
  if ('missing' in calculate(formula, answers)) return null;
  const used = new Map<string, Explanation['used'][number]>();
  const steps: Working[] = [];
  const use = (input: string, money: boolean): Answer => {
    const value = answers[input] ?? 0;
    used.set(input, { input, value, money: money || used.get(input)?.money === true });
    return value;
  };
  const walkRule = (rule: Rule): void => {
    if ('all' in rule) rule.all.forEach(walkRule);
    else if ('any' in rule) rule.any.forEach(walkRule);
    else if ('not' in rule) walkRule(rule.not);
    else if ('input' in rule && answers[rule.input] !== undefined) use(rule.input, typeof rule.value === 'object' && 'cents' in rule.value);
  };
  const run = (f: Formula): Exact => {
    const cents = (x: Exact): number => x.round();
    if ('cents' in f) return Exact.of(f.cents);
    if ('input' in f) return Exact.of(Number(use(f.input, true)));
    if ('if' in f) {
      walkRule(f.if);
      return run(evaluate(f.if, answers).truth === 'true' ? f.then : f.else);
    }
    if ('bands' in f) {
      const of = run(f.bands).round();
      const cents = inBands(Exact.of(of), f.size, f.each);
      if (cents !== 0) steps.push({ op: 'bands', of, size: f.size, each: f.each, cents });
      return Exact.of(cents);
    }
    if ('times' in f) {
      const from = steps.length;
      const of = run(f.times);
      if ('rate' in f) {
        const out = of.times(Exact.rate(f.rate));
        if (cents(of) !== 0) steps.push({ op: 'rate', of: cents(of), rate: f.rate, cents: cents(out) });
        return out;
      }
      const count = Number(use(f.count, false));
      const out = of.times(Exact.of(count));
      if (count === 0) steps.splice(from);
      else steps.push({ op: 'count', of: cents(of), input: f.count, count, cents: cents(out) });
      return out;
    }
    const op = 'add' in f ? 'add' : 'subtract' in f ? 'subtract' : 'min' in f ? 'smallest' : 'largest';
    const parts = ('add' in f ? f.add : 'subtract' in f ? f.subtract : 'min' in f ? f.min : f.max).map((part) => {
      const from = steps.length;
      const value = run(part);
      return { value, from, to: steps.length };
    });
    const join = (a: Exact, b: Exact): Exact => (op === 'add' ? a.plus(b) : op === 'subtract' ? a.minus(b) : op === 'smallest' ? a.min(b) : a.max(b));
    const out = parts.map((p) => p.value).reduce(join);
    const zero = (p: (typeof parts)[number]): boolean => cents(p.value) === 0;
    // Adding zero, or a floor of zero that was not reached, says nothing.
    const shown = op === 'add' || op === 'largest' ? parts.filter((p) => !zero(p)) : op === 'subtract' ? parts.filter((p, i) => i === 0 || !zero(p)) : parts;
    // The working behind a part that came to nothing goes too.
    for (const p of [...parts].reverse()) if (!shown.includes(p)) steps.splice(p.from, p.to - p.from);
    if (shown.length > 1 || (op === 'largest' && shown.some((p) => cents(p.value) < 0))) steps.push({ op, parts: (op === 'largest' && shown.length === 1 ? parts : shown).map((p) => cents(p.value)), cents: cents(out) });
    return out;
  };
  run(formula);
  return { used: [...used.values()], steps };
}

export type Calculation = { cents: number } | { missing: string[] };

/** Works out an amount, or names the answers it still needs. Exact until the final rounding to the cent. */
export function calculate(formula: Formula, answers: Answers): Calculation {
  const missing = new Set<string>();
  const number = (name: string): Exact => {
    const answer = answers[name];
    if (answer === undefined) {
      missing.add(name);
      return Exact.ZERO;
    }
    if (typeof answer !== 'number') throw new TypeError(`"${name}" must be a number`);
    return Exact.of(answer);
  };
  const run = (f: Formula): Exact => {
    if ('cents' in f) return Exact.of(f.cents);
    if ('input' in f) return number(f.input);
    if ('add' in f) return f.add.map(run).reduce((a, b) => a.plus(b));
    if ('subtract' in f) return run(f.subtract[0]).minus(run(f.subtract[1]));
    if ('min' in f) return f.min.map(run).reduce((a, b) => a.min(b));
    if ('max' in f) return f.max.map(run).reduce((a, b) => a.max(b));
    if ('times' in f) return run(f.times).times('rate' in f ? Exact.rate(f.rate) : number(f.count));
    if ('bands' in f) return Exact.of(inBands(run(f.bands), f.size, f.each));
    const test = evaluate(f.if, answers);
    if (test.truth === 'unknown') {
      // Both branches could apply, so ask for everything that would settle the test.
      for (const name of test.missing.length > 0 ? test.missing : inputsUsed(f.if)) missing.add(name);
      return Exact.ZERO;
    }
    return run(test.truth === 'true' ? f.then : f.else);
  };
  const result = run(formula);
  return missing.size > 0 ? { missing: [...missing] } : { cents: result.round() };
}

/** A span of possible amounts. Null means there is no limit on that side. */
interface Span { low: Exact | null; high: Exact | null }

/**
 * The most a formula can come to whatever the answers are, in whole cents, or null when the answers set no limit.
 * It is what a program's public page shows as "up to", before anyone answers a question.
 * Every answer is taken to be zero or more, which holds for the amounts and counts that formulas use.
 */
export function ceiling(formula: Formula): number | null {
  const both = (a: Exact | null, b: Exact | null, f: (x: Exact, y: Exact) => Exact): Exact | null => (a === null || b === null ? null : f(a, b));
  // For the smaller of two values a missing limit is no limit at all, so the other side wins.
  const either = (a: Exact | null, b: Exact | null, f: (x: Exact, y: Exact) => Exact): Exact | null => (a === null ? b : b === null ? a : f(a, b));
  const positive = (x: Exact | null): boolean => x === null || x.isMoreThan(Exact.ZERO);
  const negative = (x: Exact | null): boolean => x === null || Exact.ZERO.isMoreThan(x);
  const run = (f: Formula): Span => {
    if ('cents' in f) return { low: Exact.of(f.cents), high: Exact.of(f.cents) };
    if ('input' in f) return { low: Exact.ZERO, high: null };
    if ('add' in f) return f.add.map(run).reduce((a, b) => ({ low: both(a.low, b.low, (x, y) => x.plus(y)), high: both(a.high, b.high, (x, y) => x.plus(y)) }));
    if ('subtract' in f) {
      const [a, b] = [run(f.subtract[0]), run(f.subtract[1])];
      return { low: both(a.low, b.high, (x, y) => x.minus(y)), high: both(a.high, b.low, (x, y) => x.minus(y)) };
    }
    if ('min' in f) return f.min.map(run).reduce((a, b) => ({ low: both(a.low, b.low, (x, y) => x.min(y)), high: either(a.high, b.high, (x, y) => x.min(y)) }));
    if ('max' in f) return f.max.map(run).reduce((a, b) => ({ low: either(a.low, b.low, (x, y) => x.max(y)), high: both(a.high, b.high, (x, y) => x.max(y)) }));
    if ('times' in f) {
      const of = run(f.times);
      if ('rate' in f) {
        const rate = Exact.rate(f.rate);
        return { low: of.low?.times(rate) ?? null, high: of.high?.times(rate) ?? null };
      }
      // A count can be anything from zero up.
      return { low: negative(of.low) ? null : Exact.ZERO, high: positive(of.high) ? null : Exact.ZERO };
    }
    if ('bands' in f) {
      const of = run(f.bands);
      return { low: Exact.ZERO, high: of.high === null ? null : Exact.of(inBands(of.high, f.size, f.each)) };
    }
    const [a, b] = [run(f.then), run(f.else)];
    return { low: both(a.low, b.low, (x, y) => x.min(y)), high: both(a.high, b.high, (x, y) => x.max(y)) };
  };
  const { high } = run(formula);
  return high === null ? null : Math.max(0, high.round());
}
