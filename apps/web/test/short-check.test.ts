import { evaluate } from '@charles/eligibility';
import { describe, expect, test } from 'vitest';
import { shortCheck } from '../lib/short-check.ts';
import { programs } from './data.ts';

const byId = (id: string) => {
  const p = programs.find((x) => x.id === id);
  if (!p) throw new Error(id);
  return p;
};

describe('the short check on a program page', () => {
  test('asks every input the rules use, or is not offered', () => {
    for (const p of programs) {
      const asked = shortCheck(p);
      if (!asked) continue;
      const open = evaluate(p.eligibility, {}).missing;
      expect(open.filter((input) => !asked.some((q) => q.input === input)), p.id).toEqual([]);
      for (const q of asked) expect(q.kind === 'choice' ? (q.choices ?? []).length : 1, `${p.id} ${q.input}`).toBeGreaterThan(0);
    }
  });
  test('is offered for most programs, but not where the whole household counts', () => {
    expect(programs.filter((p) => shortCheck(p) !== null).length).toBeGreaterThan(programs.length / 2);
    expect(shortCheck(byId('canada-child-benefit'))).toBeNull();
  });
  test('names every province, because some rules turn on one', () => {
    const asked = programs.map(shortCheck).flatMap((q) => q ?? []).find((q) => q.input === 'person.province');
    expect(asked?.choices).toHaveLength(13);
  });
});
