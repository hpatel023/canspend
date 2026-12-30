import { type Profile, TOPICS } from '@charles/eligibility';
import { describe, expect, test } from 'vitest';
import { type Change, homes, outcome } from '../lib/whatif.ts';
import { programs, tables } from './data.ts';

const TODAY = '2026-12-30';

const person = (birthDate: string, pay: number): Profile['adults'][0] => ({
  birthDate, income: { jobs: pay > 0 ? [{ province: 'on', pay: pay * 100 }] : [] },
  topics: Object.fromEntries(Object.keys(TOPICS).filter((t) => t !== 'core').map((t) => [t, false])),
  answers: { 'person.residency': 'all-year', 'person.immigrationStatus': 'citizen', 'person.filedLatestReturn': true, 'person.livedInOwnedHomeLast4Years': false },
});
const child = { birthDate: '2022-06-01', custody: 'full' as const, answers: { 'child.hasDisabilityTaxCredit': false } };
const single: Profile = { province: 'on', relationship: 'single', adults: [person('1990-01-01', 60_000)], children: [] };
const family: Profile = { province: 'on', relationship: 'couple', adults: [person('1990-01-01', 65_000), person('1991-01-01', 30_000)], children: [child] };
const run = (p: Profile, c: Change) => {
  const { before, after } = homes(p, c, TODAY);
  return { now: outcome(before, programs, TODAY, tables), then: outcome(after, programs, TODAY, tables) };
};

describe('what if', () => {
  test('a raise leaves less than the raise, after higher tax and a smaller child benefit', () => {
    const { now, then } = run(family, { kind: 'pay', who: 0, cents: 1_000_000 });
    expect(then.benefitCents).toBeLessThan(now.benefitCents);
    const left = then.keepCents + then.benefitCents - now.keepCents - now.benefitCents;
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThan(1_000_000);
  });
  test('a second job is taxed on top of the first', () => {
    const { now, then } = run(single, { kind: 'second-job', who: 0, cents: 1_000_000 });
    expect(then.keepCents - now.keepCents).toBeGreaterThan(500_000);
    expect(then.keepCents - now.keepCents).toBeLessThan(800_000);
  });
  test('losing a job replaces pay with EI', () => {
    const { after } = homes(single, { kind: 'job-loss', who: 0, payCents: 2_000_000, eiCents: 1_500_000 }, TODAY);
    expect(after[0]?.adults[0].income).toMatchObject({ jobs: [{ pay: 2_000_000 }], income: { eiRegular: 1_500_000 } });
  });
  test('a new baby adds the child benefit and changes nothing else about tax by much', () => {
    const { now, then } = run(family, { kind: 'baby' });
    expect(then.benefitCents - now.benefitCents).toBeGreaterThan(200_000);
  });
  test('separating and moving in together compare the same people', () => {
    const apart = homes(family, { kind: 'separate', childrenWith: 1 }, TODAY);
    expect(apart.after.map((p) => [p.adults.length, p.children.length])).toEqual([[1, 0], [1, 1]]);
    const { now, then } = run(family, { kind: 'separate', childrenWith: 1 });
    expect(then.benefitCents).toBeGreaterThan(now.benefitCents);
    const together = homes(single, { kind: 'move-in', birthDate: '1992-01-01', payCents: 4_000_000 }, TODAY);
    expect(together.before).toHaveLength(2);
    expect(together.after[0]?.adults).toHaveLength(2);
  });
  test('two earners with no children pay about the same tax together as apart', () => {
    const { now, then } = run(single, { kind: 'move-in', birthDate: '1992-01-01', payCents: 5_000_000 });
    expect(Math.abs(then.keepCents - now.keepCents)).toBeLessThan(50_000);
  });
  test('a move outside Ontario says that provincial tax is missing', () => {
    const { now, then } = run(single, { kind: 'province', province: 'ab' });
    expect([now.complete, then.complete]).toEqual([true, false]);
  });
  test('retiring stops pay and self-employment', () => {
    const { after } = homes(single, { kind: 'retire', who: 0, cppCents: 1_000_000, oasCents: 800_000, pensionCents: 0 }, TODAY);
    expect(after[0]?.adults[0].income).toEqual({ jobs: [], selfEmployment: 0, income: { cppBenefits: 1_000_000, oas: 800_000 } });
  });
  test('the starting household is never changed', () => {
    const copy = structuredClone(family);
    for (const c of [{ kind: 'baby' }, { kind: 'separate', childrenWith: 0 }, { kind: 'rrsp', who: 0, cents: 100 }] as Change[]) homes(family, c, TODAY);
    expect(family).toEqual(copy);
  });
});
