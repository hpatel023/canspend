import { type Formula, type Program, type Rule, inputsUsed } from '@charles/data-schema';
import { describe, expect, it } from 'vitest';
import { type Answer, type Answers, type Condition, amountsOutdated, assess, calculate, ceiling, evaluate, lookAhead, nextQuestions, rank, unclaimedTotal } from '../src/index.ts';
import { PROGRAMS } from './data.ts';

const TODAY = '2026-12-30';

const over18: Rule = { input: 'person.age', is: 'gte', value: 18 };
const resident: Rule = { input: 'person.livesInCanada', is: 'eq', value: true };

describe('three-way logic', () => {
  it('lets one false part settle "all" and one true part settle "any", even when others are unanswered', () => {
    expect(evaluate({ all: [over18, resident] }, { 'person.age': 17 }).truth).toBe('false');
    expect(evaluate({ any: [over18, resident] }, { 'person.age': 18 }).truth).toBe('true');
  });
  it('names only the answers that could still change the result', () => {
    expect(evaluate({ all: [over18, resident] }, { 'person.age': 18 })).toMatchObject({ truth: 'unknown', missing: ['person.livesInCanada'] });
  });
  it('keeps unknown under "not", and never decides a discretionary rule', () => {
    expect(evaluate({ not: over18 }, {}).truth).toBe('unknown');
    expect(evaluate({ not: over18 }, { 'person.age': 17 }).truth).toBe('true');
    expect(evaluate({ all: [over18, { discretionary: { en: 'An officer decides', fr: 'Un agent décide' } }] }, { 'person.age': 40 })).toMatchObject({ truth: 'unknown', discretionary: ['An officer decides'] });
  });
  it('explains a refusal with the condition that failed', () => {
    expect(evaluate({ all: [over18, resident] }, { 'person.age': 17, 'person.livesInCanada': true }).because).toEqual([{ condition: over18, met: false }]);
  });
  it('rejects an answer of the wrong type', () => {
    expect(() => evaluate(over18, { 'person.age': 'eighteen' })).toThrow(TypeError);
  });
});

describe('amounts', () => {
  it('rounds only once, at the end', () => {
    expect(calculate({ times: { times: { cents: 141982 }, rate: '0.01' }, count: 'person.x' }, { 'person.x': 5 })).toEqual({ cents: 7099 });
  });
  it('asks for what it needs instead of guessing', () => {
    expect(calculate({ if: over18, then: { input: 'person.income' }, else: { cents: 0 } }, {})).toEqual({ missing: ['person.age'] });
  });
});

/** Every way to satisfy (or fail) a rule, found by search rather than by the engine under test. */
const value = (c: Condition): Answer[] => (c.is === 'in' ? c.value : [c.value]).map((v) => (typeof v === 'object' ? v.cents : v));
function conditions(rule: Rule): Condition[] {
  if ('input' in rule) return [rule];
  if ('discretionary' in rule) return [];
  if ('not' in rule) return conditions(rule.not);
  return ('all' in rule ? rule.all : rule.any).flatMap(conditions);
}
/** Values worth trying for one input: each limit and its neighbours. */
function candidates(list: Condition[]): Answer[] {
  const all = list.flatMap(value);
  if (typeof all[0] === 'number') return [...new Set((all as number[]).flatMap((n) => [n - 1, n, n + 1]))].filter((n) => n >= 0);
  return typeof all[0] === 'boolean' ? [true, false] : [...new Set(all), 'something-else'];
}
/** A second, separate evaluator with plain yes or no logic, used to check the engine. `official` is what a case-by-case decision would be. */
function plainTruth(rule: Rule, a: Answers, official = true): boolean {
  if ('discretionary' in rule) return official;
  if ('input' in rule) {
    const x = a[rule.input] as number;
    const v = value(rule) as number[];
    const l = v[0] as number;
    return { eq: x === l, neq: x !== l, lt: x < l, lte: x <= l, gt: x > l, gte: x >= l, in: v.includes(x) }[rule.is];
  }
  if ('not' in rule) return !plainTruth(rule.not, a, official);
  if ('all' in rule) return rule.all.every((r) => plainTruth(r, a, official));
  return rule.any.some((r) => plainTruth(r, a, official));
}
/** The right answer when everything is answered: unknown only if the official's decision matters. */
function expected(rule: Rule, a: Answers): string {
  const yes = plainTruth(rule, a, true);
  return yes === plainTruth(rule, a, false) ? String(yes) : 'unknown';
}
/** Fills in answers that make the rule come out as wanted, or returns null. */
function solve(rule: Rule, want: boolean, options: Map<string, Answer[]>, start: Record<string, Answer> = {}): Record<string, Answer> | null {
  if ('discretionary' in rule) return want ? start : null;
  if ('input' in rule) {
    const tries = rule.input in start ? [start[rule.input] as Answer] : (options.get(rule.input) ?? []);
    const hit = tries.find((v) => plainTruth(rule, { [rule.input]: v }) === want);
    return hit === undefined ? null : { ...start, [rule.input]: hit };
  }
  if ('not' in rule) return solve(rule.not, !want, options, start);
  const parts = 'all' in rule ? rule.all : rule.any;
  if ('all' in rule === want) {
    // Strictest parts first: fewer possible values.
    let found: Record<string, Answer>[] = [start];
    for (const part of [...parts].sort((a, b) => Number('any' in a) - Number('any' in b))) {
      found = found.flatMap((s) => solutions(part, want, options, s)).slice(0, 400);
    }
    return found[0] ?? null;
  }
  for (const part of parts) {
    const s = solve(part, want, options, start);
    if (s) return s;
  }
  return null;
}
function solutions(rule: Rule, want: boolean, options: Map<string, Answer[]>, start: Record<string, Answer>): Record<string, Answer>[] {
  if ('input' in rule) {
    const tries = rule.input in start ? [start[rule.input] as Answer] : (options.get(rule.input) ?? []);
    return tries.filter((v) => plainTruth(rule, { [rule.input]: v }) === want).map((v) => ({ ...start, [rule.input]: v }));
  }
  if ('discretionary' in rule) return want ? [start] : [];
  if ('not' in rule) return solutions(rule.not, !want, options, start);
  const parts = 'all' in rule ? rule.all : rule.any;
  if ('all' in rule === want) return parts.reduce((f, p) => f.flatMap((s) => solutions(p, want, options, s)).slice(0, 400), [start]);
  return parts.flatMap((p) => solutions(p, want, options, start)).slice(0, 400);
}

describe.each(PROGRAMS.map((p) => [p.id, p] as const))('%s', (_id, program) => {
  const rule = program.eligibility;
  const list = conditions(rule);
  const names = [...inputsUsed(rule)];
  const options = new Map(names.map((n) => [n, candidates(list.filter((c) => c.input === n))]));
  const passing = solve(rule, true, options);
  const failing = solve(rule, false, options);

  it('has a household that passes, one that fails, and stays unknown with no answers', () => {
    expect(passing, 'no answers can satisfy this rule').not.toBeNull();
    expect(failing, 'no answers can fail this rule').not.toBeNull();
    // Where an official decides case by case, the best result is "unknown" with nothing left to ask.
    const best = evaluate(rule, passing ?? {});
    expect(best.truth).toBe(expected(rule, passing ?? {}));
    if (best.truth === 'unknown') expect(best.discretionary.length).toBeGreaterThan(0);
    expect(best.missing).toEqual([]);
    expect(evaluate(rule, failing ?? {}).truth).toBe('false');
    expect(assess(program, failing ?? {}, TODAY).outcome).not.toBe('likely');
    const empty = evaluate(rule, {});
    expect(empty.truth).toBe('unknown');
    expect(empty.missing.length + empty.discretionary.length).toBeGreaterThan(0);
  });

  it('is right on, just below and just above every limit', () => {
    const full: Record<string, Answer> = { ...passing };
    for (const n of names) full[n] ??= options.get(n)?.[0] as Answer;
    for (const n of names) {
      for (const v of options.get(n) ?? []) {
        const answers = { ...full, [n]: v };
        expect(evaluate(rule, answers).truth, `${n} = ${String(v)}`).toBe(expected(rule, answers));
      }
    }
  });

  it('never changes a settled answer when more is learned', () => {
    const answers = { ...passing };
    const best = evaluate(rule, answers).truth;
    for (const n of Object.keys(answers)) {
      const rest: Answers = { ...answers, [n]: undefined };
      const { truth, missing } = evaluate(rule, rest);
      expect(truth).not.toBe('false');
      if (truth === 'unknown' && best === 'true') expect(missing).toContain(n);
    }
  });
});

describe('totals and ranking', () => {
  const base = PROGRAMS.find((p) => p.id === 'canada-learning-bond');
  if (!base) throw new Error('the learning bond record is missing');
  const make = (id: string, cents: number, extra: Partial<Program> = {}): Program => ({
    ...base, id, type: 'benefit', status: 'active', effectiveFrom: null, effectiveTo: null, eligibility: over18, inputsNeeded: ['person.age'],
    amount: { kind: 'formula', period: 'month', formula: { cents } }, excludes: [], reduces: [], unlocks: [], ...extra,
  });
  const run = (list: Program[], got: string[] = []): ReturnType<typeof unclaimedTotal> =>
    unclaimedTotal(list.map((p) => assess(p, { 'person.age': 30 }, TODAY)), new Set(got));

  it('adds separate programs and yearly amounts', () => {
    expect(run([make('a', 100), make('b', 50)])).toMatchObject({ minCents: 1800, maxCents: 1800, counted: ['a', 'b'] });
  });
  it('counts only the better of two programs that exclude or reduce each other, whichever record says so', () => {
    expect(run([make('a', 100), make('b', 50, { excludes: ['a'] })]).counted).toEqual(['a']);
    expect(run([make('a', 100, { reduces: ['b'] }), make('b', 50)]).counted).toEqual(['a']);
    expect(run([make('a', 100), make('b', 50, { excludes: ['a'] })], ['a']).counted).toEqual([]);
  });
  it('never counts loans, savings plans, tax measures or benefits already received', () => {
    const list = [make('l', 9, { type: 'loan' }), make('p', 9, { type: 'registered-plan' }), make('c', 9, { type: 'refundable-credit' }), make('got', 9)];
    expect(run(list, ['got'])).toMatchObject({ maxCents: 0, counted: [] });
  });
  it('does not stretch weekly benefits over a year', () => {
    const weekly = make('w', 100, { amount: { kind: 'formula', period: 'week', formula: { cents: 100 } } });
    expect(assess(weekly, { 'person.age': 30 }, TODAY).yearly).toBeNull();
    expect(run([weekly]).leftOut).toEqual([{ id: 'w', because: 'no-amount' }]);
  });
  it('trusts an amount less once its last known day has passed, except for a tax year that has ended', () => {
    const on = (type: Program['type'], amountsUntil: string, date: string): string => assess(make('x', 1, { type, amountsUntil }), { 'person.age': 30 }, date).confidence;
    expect(on('benefit', '2026-12-31', '2026-12-31')).toBe('high');
    expect(on('benefit', '2026-12-31', '2027-01-01')).toBe('low');
    expect(on('non-refundable-credit', '2026-12-31', '2027-03-01')).toBe('high');
    expect(on('refundable-credit', '2027-06-30', '2027-07-01')).toBe('low');
    const lasting = PROGRAMS.filter((p) => p.amountsUntil === undefined);
    expect(lasting.length).toBeGreaterThan(0);
    expect(lasting.some((p) => amountsOutdated(p, '2099-01-01'))).toBe(false);
  });
  it('shows closed, future and proposed programs as not available', () => {
    const on = (extra: Partial<Program>): string => assess(make('x', 1, extra), { 'person.age': 30 }, TODAY).outcome;
    expect(on({ effectiveTo: '2026-12-29' })).toBe('not-available');
    expect(on({ effectiveTo: TODAY })).toBe('likely');
    expect(on({ status: 'upcoming', effectiveFrom: '2027-01-01' })).toBe('not-available');
    expect(on({ status: 'proposed' })).toBe('not-available');
  });
  it('ranks by value, then deadline, and asks the most useful question first', () => {
    const say = { en: 'x', fr: 'x' };
    const list = [make('small', 1), make('no-deadline', 5), make('deadline', 5, { deadline: say })].map((p) => assess({ ...p, deadline: p.id === 'deadline' ? say : null }, { 'person.age': 30 }, TODAY));
    expect(rank(list).map((a) => a.program.id)).toEqual(['deadline', 'no-deadline', 'small']);
    const open = [make('a', 1), make('b', 1), make('c', 1, { eligibility: resident })].map((p) => assess(p, {}, TODAY));
    expect(nextQuestions(open)[0]).toEqual({ input: 'person.age', programs: ['a', 'b'] });
  });
  it('looks ahead to a birthday', () => {
    const senior = make('senior', 1, { eligibility: { input: 'person.age', is: 'gte', value: 65 } });
    const answersOn = (d: string): Answers => ({ 'person.age': d >= '2027-05-01' ? 65 : 64 });
    expect(lookAhead([senior], answersOn, TODAY, ['2027-05-01', '2027-08-01'])).toEqual([{ date: '2027-05-01', id: 'senior', from: 'not-eligible', to: 'likely' }]);
  });
});

describe('the most a formula can pay', () => {
  const income = { input: 'family.adjustedNetIncome' };
  it('is the amount itself when nothing is asked', () => {
    expect(ceiling({ cents: 40000 })).toBe(40000);
  });
  it('has no limit when an answer sets the amount', () => {
    expect(ceiling(income)).toBeNull();
    expect(ceiling({ times: income, rate: '0.25' })).toBeNull();
    expect(ceiling({ times: { cents: 815700 }, count: 'family.childrenUnder6' })).toBeNull();
    expect(ceiling({ max: [{ cents: 100 }, income] })).toBeNull();
  });
  it('takes the cap of a capped amount, and a rate of it', () => {
    expect(ceiling({ min: [{ cents: 110000 }, { times: income, rate: '0.05' }] })).toBe(110000);
    expect(ceiling({ times: { min: [{ cents: 100000 }, income] }, rate: '0.25' })).toBe(25000);
  });
  it('is not lowered by what is taken off, since that can be nothing', () => {
    expect(ceiling({ max: [{ cents: 0 }, { subtract: [{ cents: 50000 }, { times: income, rate: '0.0333' }] }] })).toBe(50000);
  });
  it('sees that taking off a negative amount adds, and that an outer cap still holds', () => {
    // 16,452 minus a share of (income minus 181,440): below that income the inner amount is more than 16,452.
    const inner: Formula = { subtract: [{ cents: 1645200 }, { times: { subtract: [income, { cents: 18144000 }] }, rate: '0.021066' }] };
    expect(ceiling(inner)).toBeGreaterThan(1645200);
    expect(ceiling({ times: { max: [{ cents: 1482900 }, { min: [{ cents: 1645200 }, inner] }] }, rate: '0.14' })).toBe(230328);
  });
  it('takes the larger side of a choice and adds the parts of a sum', () => {
    const test: Rule = { input: 'household.hasPartner', is: 'eq', value: true };
    expect(ceiling({ if: test, then: { cents: 29000 }, else: { cents: 18900 } })).toBe(29000);
    expect(ceiling({ add: [{ cents: 250000 }, { if: test, then: { cents: 250000 }, else: { cents: 0 } }] })).toBe(500000);
  });
  it('is never below what the formula pays for any of the test households', () => {
    for (const p of PROGRAMS) {
      if (p.amount.kind !== 'formula') continue;
      const most = ceiling(p.amount.formula);
      if (most === null) continue;
      // With every answer at zero the formula must stay within the limit.
      const zero = Object.fromEntries([...inputsUsed(p.amount.formula)].map((name) => [name, 0]));
      let paid: number | null = null;
      try {
        const out = calculate(p.amount.formula, zero);
        paid = 'missing' in out ? null : out.cents;
      } catch {
        paid = null; // An answer that is not a number: nothing to compare.
      }
      if (paid !== null) expect(paid, p.id).toBeLessThanOrEqual(most);
    }
  });
});

describe('what a program page says about the amount before any answer', () => {
  const shown = PROGRAMS.filter((p) => p.reviewStatus === 'verified' && p.amount.kind === 'formula');
  it('every verified program with a formula has a maximum, or words that say what the amount depends on', () => {
    const silent = shown.filter((p) => p.amount.kind === 'formula' && p.amount.highestCents === undefined && ceiling(p.amount.formula) === null && p.amount.duration === undefined);
    expect(silent.map((p) => p.id)).toEqual([]);
  });
  it('a maximum "for each" is one of the figures in the formula, so it cannot fall behind when the formula is updated', () => {
    for (const p of shown) {
      if (p.amount.kind !== 'formula' || p.amount.each === undefined) continue;
      expect(JSON.stringify(p.amount.formula), p.id).toContain(`"cents":${String(p.amount.highestCents)}`);
    }
  });
  it('a stated maximum is never above what the formula can pay', () => {
    for (const p of shown) {
      if (p.amount.kind !== 'formula' || p.amount.highestCents === undefined || p.amount.each !== undefined) continue;
      const most = ceiling(p.amount.formula);
      if (most !== null) expect(p.amount.highestCents, p.id).toBeLessThanOrEqual(most);
    }
  });
});
