import { assessHousehold, situationOn } from '@charles/eligibility';
import { expect, test } from 'vitest';
import { STAGES } from '../lib/ages.ts';
import { EMPTY, type Saved, toProfile } from '../lib/saved.ts';
import { nextSteps, stageFor } from '../lib/steps.ts';
import { samplePay } from '../lib/try-pay.ts';
import { programs, tables } from './data.ts';

const TODAY = '2026-12-30';
const [blank] = EMPTY.people;
if (!blank) throw new Error('No person');
const saved = (more: Partial<Saved> = {}, answers = {}): Saved => ({ ...EMPTY, ready: true, people: [{ ...blank, birthDate: '1994-05-10', incomeDone: true, answers }], ...more });
const all = (s: Saved) => {
  const profile = toProfile(s);
  if (!profile) throw new Error('No profile');
  return assessHousehold(programs, situationOn(profile, TODAY, tables));
};
const done = (s: Saved): Record<string, boolean> => Object.fromEntries(nextSteps(s, 1, all(s), 0).map((x) => [x.id, x.done]));

test('filing is a step only once we know about it, and it comes first', () => {
  expect(done(saved())).not.toHaveProperty('file');
  const late = saved({}, { 'person.filedLatestReturn': false });
  expect(nextSteps(late, 1, all(late), 0)[0]).toEqual({ id: 'file', done: false });
  expect(done(saved({}, { 'person.filedLatestReturn': true })).file).toBe(true);
});
test('questions left to answer come before everything else', () => {
  const s = saved();
  expect(nextSteps(s, 1, all(s), 3)[0]).toEqual({ id: 'answers', done: false });
});
test('a step is done when the household did it', () => {
  expect(done(saved())).toMatchObject({ budget: false, goal: false, bills: false });
  const items = [{ id: 'a' }] as unknown as Saved['items'];
  expect(done(saved({ items }))).toMatchObject({ budget: true, goal: false });
});
test('every adult age has a stage on the Money by age page', () => {
  expect([18, 24, 25, 44, 45, 59, 60, 64, 65, 90].map(stageFor)).toEqual(['starting', 'starting', 'building', 'building', 'middleLife', 'middleLife', 'near', 'near', 'retired', 'retired']);
  const ids = new Set<string>(STAGES.map((s) => s.id));
  for (let age = 18; age < 110; age++) expect(ids).toContain(stageFor(age));
});
test('the example on the home page adds up at every pay', () => {
  for (const year of [2026, 2027]) {
    const table = tables[String(year)];
    if (!table?.ontario) throw new Error('No table');
    let before = 0;
    for (let cents = 0; cents <= 25_000_000; cents += 500_000) {
      const s = samplePay(cents, year, table.federal, table.ontario);
      expect(s.keep + s.federal + s.provincial + s.cpp).toBe(cents);
      expect(s.keep).toBeGreaterThanOrEqual(before);
      before = s.keep;
    }
  }
});
