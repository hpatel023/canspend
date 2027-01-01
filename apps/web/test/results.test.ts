import { type HouseholdAssessment, type Tables, assessHousehold, situationOn } from '@charles/eligibility';
import { describe, expect, test } from 'vitest';
import { percentText, rateFromPercent } from '../lib/format.ts';
import { budgetMoney, claimFrom, claimsFor, fromPaycheques, groupOf, paycheque, receivedBenefits, suggested, taxAlreadyTaken, viewCounts } from '../lib/results.ts';
import { SAMPLES, sampleHousehold } from '../lib/sample.ts';
import { EMPTY, type Person, type Saved, newPerson, readSaved, toProfile } from '../lib/saved.ts';
import { programs, tables } from './data.ts';

const TODAY = '2026-12-30';
const person = (change: Partial<Person>): Person => ({ ...newPerson(), birthDate: '1980-01-01', incomeDone: true, ...change });
const saved = (people: Person[], change: Partial<Saved> = {}): Saved => ({ ...EMPTY, ready: true, relationship: people.length === 2 ? 'couple' : 'single', people, ...change });
const look = (s: Saved, using: Tables = tables) => {
  const profile = toProfile(s);
  if (!profile) throw new Error('No profile');
  const situation = situationOn(profile, TODAY, using);
  if (!situation.tax) throw new Error('No tax');
  return { tax: situation.tax, all: assessHousehold(programs, situation) };
};
const money = (p: Person) => {
  const adult = look(saved([p])).tax.adults[0];
  if (!adult) throw new Error('No adult');
  return { ...budgetMoney(p, adult, tables, TODAY), adult };
};
const pay = { id: 'j', cents: 250_000, every: 'biweekly', province: 'on' } as const;

describe('money for a budget', () => {
  test('one job is only its take-home pay, with no refund or pension saving counted as income', () => {
    const m = money(person({ pays: [pay], retirementPlanCents: 300_000 }));
    expect(m.jobs).toHaveLength(1);
    expect(m.jobs[0]?.cents).toBeLessThan(250_000 - 300_000 / 26);
    expect(m.otherYearly).toBe(0);
    // Take-home pay and the year's tax are rounded differently, so only a few dollars may be left.
    expect(m.taxYearly).toBeLessThan(5_000);
  });
  test('tax on gig income is a cost to set aside', () => {
    const [with_, without] = [money(person({ pays: [pay], selfEmploymentCents: 1_000_000 })), money(person({ pays: [pay] }))];
    expect(with_.otherYearly).toBe(1_000_000);
    expect(with_.taxYearly - without.taxYearly).toBeGreaterThan(200_000);
    expect(with_.taxYearly).toBeLessThan(500_000);
  });
  test('a job without a paycheque figure counts before tax, with its tax set aside', () => {
    const m = money(person({ pays: [{ ...pay, province: 'bc' }] }));
    expect(m.jobs[0]?.cents).toBe(250_000);
    expect(m.taxYearly).toBe(m.adult.federalTax + (m.adult.provincialTax ?? 0) + m.adult.cppAndEi + m.adult.benefitRepayment);
  });
  test('a refund is not guessed when a payer already takes tax', () => {
    expect(taxAlreadyTaken(person({ others: [{ id: 'a', kind: 'pension', cents: 100 }] }))).toBe(true);
    expect(taxAlreadyTaken(person({ others: [{ id: 'a', kind: 'interest', cents: 100 }] }))).toBe(false);
  });
  test('a pension entered as income is not added again as a benefit', () => {
    const answers = { 'person.residency': 'all-year', 'person.immigrationStatus': 'citizen', 'person.filedLatestReturn': true, 'person.alwaysLivedInCanada': true, 'person.receivesOldAgeSecurity': true, 'person.oasMonthsDeferredAfter65': 0 };
    const { all } = look(saved([person({ birthDate: '1955-01-01', others: [{ id: 'a', kind: 'oas', cents: 880_000 }], topics: { retirement: true }, answers })]));
    expect(all.find((a) => a.program.id === 'old-age-security-pension')).toMatchObject({ receiving: true, inIncome: true });
    expect(receivedBenefits(all).map((r) => r.id)).not.toContain('old-age-security-pension');
  });
});

describe('claims', () => {
  test('the tracker and the claim list agree', () => {
    expect((['not-started', 'gathering', 'submitted', 'waiting', 'approved', 'refused', 'received'] as const).map(claimFrom)).toEqual([undefined, undefined, 'claimed', 'claimed', 'claimed', 'not-receiving', 'receiving']);
    const [first] = look(saved([person({})])).all;
    if (!first) throw new Error('No programs');
    expect(groupOf({ ...first, claim: 'claimed' })).toBe('claimed');
    expect(groupOf({ ...first, claim: 'receiving' })).toBe('receiving');
  });
  test('a cost the couple shares goes on the return the tax estimate chose, once', () => {
    const { all, tax } = look(saved([person({}), person({})]));
    const donation = all.filter((a) => a.program.id === 'charitable-donation-credit');
    expect(donation).toHaveLength(2);
    const choices = { ...tax.choices, donationsBy: 1 };
    const ids = (adult: number): HouseholdAssessment[] => claimsFor(adult, donation, choices, 2);
    expect([ids(0).length, ids(1).length]).toEqual([0, 1]);
  });
});

test('children keep their claims when another child is removed, and older copies still work', () => {
  const old = JSON.stringify({ ...EMPTY, kids: [{ name: 'A', birthDate: '2020-01-01', custody: 'full', answers: {} }, { name: 'B', birthDate: '2021-01-01', custody: 'full', answers: {} }] });
  const read = readSaved(old);
  expect(read?.kids.map((k) => k.id)).toEqual(['0', '1']);
  const profile = toProfile({ ...saved([person({})]), kids: (read?.kids ?? []).slice(1) });
  expect(profile?.children[0]?.id).toBe('1');
});

test('rates are read and shown without losing digits, up to payday-loan levels', () => {
  const pairs: [string, string, string][] = [['5.25', '0.0525', '5.25'], ['5', '0.05', '5'], ['19,99', '0.1999', '19.99'], ['100', '1.00', '100'], ['391.5', '3.915', '391.5'], ['0.5', '0.005', '0.5'], ['0', '0.00', '']];
  for (const [typed, rate, shown] of pairs) {
    expect(rateFromPercent(typed)).toBe(rate);
    expect(percentText(rate)).toBe(shown);
  }
  expect(percentText('0')).toBe('');
  expect(['', 'abc', '1000', '-5', '5.12345'].map(rateFromPercent)).toEqual([null, null, null, null, null]);
});

describe('suggestions', () => {
  const list = (s: Saved) => {
    const { tax, all } = look(s);
    return suggested(all, tax.choices, s.people.length);
  };
  test.each(SAMPLES)('the %s sample reads back whole and gets three different suggestions', (id) => {
    for (const locale of ['en', 'fr'] as const) {
      const sample = sampleHousehold(id, locale, TODAY);
      expect(readSaved(JSON.stringify(sample))).toEqual(sample);
      expect(sample.people.flatMap((p) => p.pays).every((j) => Number.isInteger(j.cents))).toBe(true);
      const top = list(sample).slice(0, 3).map((a) => a.program.id);
      expect(new Set(top).size).toBe(3);
    }
  });
  test('credits that everyone gets are left out, and only likely programs are in', () => {
    for (const id of SAMPLES) {
      const found = list(sampleHousehold(id, 'en', TODAY));
      expect(found.map((a) => a.program.id)).not.toContain('basic-personal-amount');
      expect(found.every((a) => a.outcome === 'likely' && !a.receiving)).toBe(true);
    }
  });
  test('a grant comes before a loan', () => {
    const ids = list(sampleHousehold('student', 'en', TODAY)).map((a) => a.program.id);
    expect(ids).toContain('canada-student-loans');
    expect(ids.indexOf('canada-student-grant-full-time')).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf('canada-student-grant-full-time')).toBeLessThan(ids.indexOf('canada-student-loans'));
  });
});

describe('pay in the sample budgets', () => {
  test('the family budget takes in what the two paycheques bring, not a round figure', () => {
    const sample = sampleHousehold('family', 'en', TODAY, tables);
    const paid = sample.people.flatMap((p) => p.pays.map((j) => paycheque(j, p.retirementPlanCents, tables, TODAY)?.takeHome ?? 0)).reduce((n, x) => n + x, 0);
    expect(paid).toBeGreaterThan(400_000);
    expect(sample.items.find((i) => i.kind === 'income')?.cents).toBe(paid);
    // Without the tables the sample still opens, with the round figure.
    expect(sampleHousehold('family', 'en', TODAY).items.find((i) => i.kind === 'income')?.cents).toBe(505_000);
  });
  test('each program is counted once in a part of the claim plan, and "Not now" holds only programs nobody can use', () => {
    const sample = sampleHousehold('family', 'en', TODAY, tables);
    const profile = toProfile(sample);
    if (!profile) throw new Error('No profile');
    const all = assessHousehold(programs, situationOn(profile, TODAY, tables));
    const counts = viewCounts(all);
    const total = Object.values(counts).reduce((n, x) => n + x, 0);
    const distinct = new Set(all.map((a) => a.program.id)).size;
    // A couple is checked person by person, so there are more results than programs.
    expect(all.length).toBeGreaterThan(distinct);
    expect(total).toBeGreaterThanOrEqual(distinct);
    expect(total).toBeLessThan(distinct + 12);
    const live = new Set(all.filter((a) => !['no', 'hidden'].includes(groupOf(a))).map((a) => a.program.id));
    expect(counts.no).toBe(distinct - live.size);
  });
  test('the paycheque total leaves out the refund and credits that arrive at tax time', () => {
    const sample = sampleHousehold('family', 'en', TODAY, tables);
    const profile = toProfile(sample);
    const tax = profile ? situationOn(profile, TODAY, tables).tax : null;
    if (!tax) throw new Error('No tax result for the sample family');
    const paid = fromPaycheques(sample.people, tax, null, tables, TODAY);
    const keep = tax.adults.reduce((n, a) => n + a.totalIncome - a.federalTax - (a.provincialTax ?? 0) - a.cppAndEi - a.benefitRepayment + a.refundableCredits, 0);
    expect(paid).not.toBeNull();
    expect(paid ?? 0).toBeLessThan(keep);
    expect(Math.round((paid ?? 0) / 12)).toBe(sample.items.find((i) => i.kind === 'income')?.cents);
    // Income that is not pay means the paycheques do not tell the whole month.
    expect(fromPaycheques(sampleHousehold('retired', 'en', TODAY, tables).people, tax, null, tables, TODAY)).toBeNull();
  });
});
