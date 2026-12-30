import { inputsUsed } from '@charles/data-schema';
import { describe, expect, it } from 'vitest';
import { type Profile, QUESTIONS, TOPICS, WORKED_OUT, ageOn, answersFor, assessHousehold, householdQuestions, householdTotal, incomeYear, situationOn, yearAhead } from '../src/index.ts';
import { PROGRAMS, TABLES, TODAY } from './data.ts';
import { PERSONAS } from './personas.ts';

/** Results never change for the same profile and date, so tests that look at every sample household share them. */
const seen = new Map<string, ReturnType<typeof assessHousehold>>();
const results = (profile: Profile, date = TODAY): ReturnType<typeof assessHousehold> => {
  const key = date + JSON.stringify(profile);
  const found = seen.get(key) ?? assessHousehold(PROGRAMS, situationOn(profile, date, TABLES));
  seen.set(key, found);
  return found;
};
const persona = (who: string): Profile => {
  const found = PERSONAS.find((p) => p.who === who);
  if (!found) throw new Error(who);
  return found.profile;
};

describe('questions', () => {
  const couple = persona('two parents with two children and child care');
  const inputs = [...new Set(PROGRAMS.flatMap((p) => p.inputsNeeded))];
  it('covers every input used by a program: each is asked or worked out', () => {
    const asked = new Set(QUESTIONS.map((q) => q.input));
    const s = situationOn(couple, TODAY, TABLES);
    const missing = PROGRAMS.flatMap((p) => {
      const known = answersFor(s, p, { adult: 0, child: 0 });
      return p.inputsNeeded.filter((n) => !asked.has(n) && !(n in known));
    });
    expect(missing).toEqual([]);
    expect(inputs.length).toBeGreaterThan(250);
  });
  it('has words for every fact, so each result can be explained', () => {
    const asked = new Set(QUESTIONS.map((q) => q.input));
    expect(inputs.filter((n) => !asked.has(n) && !WORKED_OUT[n])).toEqual([]);
  });
  it('asks nothing twice, and writes every question and topic in both languages', () => {
    expect(new Set(QUESTIONS.map((q) => q.input)).size).toBe(QUESTIONS.length);
    for (const { text, choices } of QUESTIONS) for (const w of [text, ...(choices ?? []).map((c) => c.label)]) expect(w.en.length > 0 && w.fr.length > 0).toBe(true);
    for (const w of Object.values(TOPICS)) expect(w.en).not.toBe(w.fr);
  });
  it('offers a choice for every value a rule looks for', () => {
    const values = new Map<string, Set<string>>();
    const walk = (node: unknown): void => {
      if (Array.isArray(node)) node.forEach(walk);
      else if (node !== null && typeof node === 'object') {
        const { input, value } = node as { input?: string; value?: unknown };
        if (input !== undefined) for (const v of [value].flat()) if (typeof v === 'string') values.set(input, (values.get(input) ?? new Set()).add(v));
        Object.values(node).forEach(walk);
      }
    };
    PROGRAMS.forEach((p) => { walk(p.eligibility); walk(p.amount); });
    for (const q of QUESTIONS) for (const v of values.get(q.input) ?? []) expect(q.choices?.map((c) => c.value), q.input).toContain(v);
  });
});

describe('sample households', () => {
  it.each(PERSONAS.map((p) => [p.who, p] as const))('%s', (_, { profile, likely, not, needsInfo = [], amounts = {} }) => {
    const all = results(profile);
    const of = (id: string): string[] => all.filter((a) => a.program.id === id).map((a) => a.outcome);
    for (const id of [...likely, ...not, ...needsInfo]) expect(PROGRAMS.some((p) => p.id === id), id).toBe(true);
    expect(likely.filter((id) => !of(id).includes('likely')), 'should be likely').toEqual([]);
    expect(not.filter((id) => of(id).some((o) => o !== 'not-eligible')), 'should be refused').toEqual([]);
    expect(needsInfo.filter((id) => !of(id).includes('needs-info')), 'should need information').toEqual([]);
    for (const [id, want] of Object.entries(amounts)) {
      const value = all.filter((a) => a.program.id === id).find((a) => a.outcome === 'likely')?.value;
      const got = value?.kind === 'exact' ? value.cents : value?.kind === 'range' ? [value.minCents, value.maxCents] : value;
      expect(got, id).toEqual(want);
    }
    // Nothing stays open without saying what would settle it.
    for (const a of all) if (a.outcome === 'needs-info') expect(a.ask.length + a.verdict.discretionary.length, a.key).toBeGreaterThan(0);
  });
  it('covers at least 30 households', () => { expect(PERSONAS.length).toBeGreaterThanOrEqual(30); });
});

describe('household rules', () => {
  it('counts age by birthday, including 29 February', () => {
    expect(ageOn('1961-12-31', TODAY)).toBe(64);
    expect(ageOn('1961-12-30', TODAY)).toBe(65);
    expect(ageOn('2008-02-29', '2026-02-28')).toBe(17);
    expect(ageOn('2008-02-29', '2026-03-01')).toBe(18);
  });
  it('uses the return from two years earlier for payments from January to June', () => {
    expect(incomeYear('benefit-year', '2027-06-30')).toBe(2025);
    expect(incomeYear('benefit-year', '2027-07-01')).toBe(2026);
    expect(incomeYear('previous', '2027-03-01')).toBe(2026);
    expect(incomeYear('two-years-before', '2027-03-01')).toBe(2025);
  });
  it('gives the same family result whichever adult is entered first', () => {
    const profile = persona('two parents with two children and child care');
    const [a, b] = profile.adults;
    if (!b) throw new Error('needs two adults');
    const both = [profile, { ...profile, adults: [b, a] as Profile['adults'] }].map((p) =>
      results(p).filter((x) => x.program.assessedOn !== 'person').map((x) => [x.key, x.outcome, x.yearly]),
    );
    expect(both[0]).toEqual(both[1]);
  });
  it('asks only about income and core facts when nothing else is known', () => {
    const profile: Profile = { province: 'on', relationship: 'single', adults: [{ birthDate: '1990-01-01' }], children: [] };
    const all = results(profile);
    expect(all.find((a) => a.program.id === 'canada-child-benefit')?.outcome).toBe('not-eligible');
    expect(all.find((a) => a.program.id === 'canada-groceries-essentials-benefit')?.outcome).toBe('needs-info');
    const asks = householdQuestions(all);
    expect(asks[0]?.ask).toEqual({ need: 'question', input: 'person.residency', adult: 0 });
    expect(asks.some((q) => q.ask.need === 'income')).toBe(true);
  });
  it('never asks a single person about a partner, or someone without children about a child', () => {
    const asks = householdQuestions(results({ province: 'on', relationship: 'single', adults: [{ birthDate: '1990-01-01' }], children: [] }));
    expect(asks.filter(({ ask }) => ask.need === 'question' && /^(partner|child)\./.test(ask.input))).toEqual([]);
  });
  it('treats automatic benefits as received once a return is filed, unless the user says otherwise', () => {
    const profile = persona('low-wage worker');
    const groceries = (p: Profile): boolean | undefined => results(p).find((a) => a.program.id === 'canada-groceries-essentials-benefit')?.receiving;
    expect(groceries(profile)).toBe(true);
    expect(householdTotal(results(profile)).counted).not.toContain('canada-groceries-essentials-benefit');
    expect(groceries({ ...profile, claims: { 'canada-groceries-essentials-benefit': 'not-receiving' } })).toBe(false);
    expect(householdTotal(results(persona('person on social assistance who does not file'))).counted).toContain('canada-groceries-essentials-benefit');
  });
  it('counts the unclaimed child benefit, and drops it once received or hidden', () => {
    const profile = persona('single parent on a low income');
    expect(householdTotal(results(profile)).counted).toContain('canada-child-benefit');
    for (const claim of ['receiving', 'not-for-me'] as const) {
      expect(householdTotal(results({ ...profile, claims: { 'canada-child-benefit': claim } })).counted).not.toContain('canada-child-benefit');
    }
  });
  it('never counts a loan or a savings plan as money gained', () => {
    for (const { who, profile } of PERSONAS) {
      const { counted } = householdTotal(results(profile));
      expect(PROGRAMS.filter((p) => counted.includes(p.id)).filter((p) => !['benefit', 'grant', 'rebate'].includes(p.type)).map((p) => p.id), who).toEqual([]);
    }
  });
  it('sees a 65th birthday coming', () => {
    const profile: Profile = { ...persona('widow aged 62') };
    const [me] = profile.adults;
    const changes = yearAhead(PROGRAMS, { ...profile, adults: [{ ...me, birthDate: '1962-06-10' }] }, TODAY, TABLES);
    expect(changes).toContainEqual(expect.objectContaining({ date: '2027-06-10', id: 'old-age-security-pension', to: 'likely' }));
    expect(changes).toContainEqual(expect.objectContaining({ date: '2027-06-10', id: 'allowance-for-the-survivor', to: 'not-eligible' }));
  });
  it('says when a result rests on an estimate of last year’s income', () => {
    const child = (p: Profile): boolean | undefined => results(p).find((a) => a.program.id === 'canada-child-benefit')?.incomeEstimated;
    expect(child(persona('family that arrived this year'))).toBe(true);
    expect(child(persona('single parent on a low income'))).toBe(false);
  });
  it('uses only inputs the record declares', () => {
    for (const p of PROGRAMS) expect([...inputsUsed(p.eligibility)].filter((n) => !p.inputsNeeded.includes(n)), p.id).toEqual([]);
  });
});
