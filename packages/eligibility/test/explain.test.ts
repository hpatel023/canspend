import { describe, expect, it } from 'vitest';
import { QUESTIONS, WORKED_OUT, assessHousehold, explain, explainAmount, returnLines, situationOn } from '../src/index.ts';
import { PERSONAS } from './personas.ts';
import { PROGRAMS, TABLES, TODAY } from './data.ts';

describe('how an amount was worked out', () => {
  it('shows only the steps that applied', () => {
    const f = { max: [{ cents: 0 }, { subtract: [{ times: { cents: 800 }, count: 'kids' }, { if: { input: 'income', is: 'gt', value: { cents: 1000 } }, then: { times: { input: 'income' }, rate: '0.10' }, else: { cents: 0 } }] }] };
    expect(explain(f as never, { kids: 2, income: 5000 })).toEqual({
      used: [{ input: 'kids', value: 2, money: false }, { input: 'income', value: 5000, money: true }],
      steps: [{ op: 'count', of: 800, input: 'kids', count: 2, cents: 1600 }, { op: 'rate', of: 5000, rate: '0.10', cents: 500 }, { op: 'subtract', parts: [1600, 500], cents: 1100 }],
    });
    expect(explain(f as never, { kids: 2 })).toBeNull();
  });
  it('ends at the amount shown, for every sample household, with words for every input', () => {
    const words = new Set([...QUESTIONS.map((q) => q.input), ...Object.keys(WORKED_OUT)]);
    let checked = 0;
    for (const { who, profile } of PERSONAS) {
      for (const a of assessHousehold(PROGRAMS, situationOn(profile, TODAY, TABLES))) {
        const e = explainAmount(a);
        if (!e || a.value.kind !== 'exact') continue;
        for (const u of e.used) expect(words.has(u.input), `${a.program.id}: ${u.input}`).toBe(true);
        const last = e.steps.at(-1);
        if (!last) continue;
        checked += 1;
        expect(Math.max(0, last.cents), `${who}: ${a.program.id}`).toBe(a.value.cents);
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
  it('finds the return line of most tax claims', () => {
    const claims = PROGRAMS.filter((p) => ['deduction', 'non-refundable-credit', 'refundable-credit'].includes(p.type));
    const without = claims.filter((p) => returnLines(p).length === 0).map((p) => p.id);
    expect(without.length).toBeLessThan(claims.length / 4);
  });
});
