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
