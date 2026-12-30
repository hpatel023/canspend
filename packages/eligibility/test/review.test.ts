import { describe, expect, it } from 'vitest';
import { type AdultProfile, type Answers, type HouseholdAssessment, type Profile, TOPICS, assessHousehold, householdTotal, situationOn, usesEstimatedIncome } from '../src/index.ts';
import { PROGRAMS, TABLES, TODAY } from './data.ts';

/** Each case was found by an independent review of the site on 2026-12-30. */
const $ = (d: number): number => d * 100;
const OFF = Object.fromEntries(Object.keys(TOPICS).filter((t) => t !== 'core').map((t) => [t, false]));
const adult = (birthDate: string, more: Partial<AdultProfile> = {}, answers: Answers = {}): AdultProfile => ({
  birthDate, income: {}, ...more, topics: { ...OFF, ...more.topics },
  answers: { 'person.residency': 'all-year', 'person.immigrationStatus': 'citizen', 'person.filedLatestReturn': true, ...answers },
});
const home = (adults: Profile['adults'], more: Partial<Profile> = {}): Profile => ({ province: 'on', relationship: adults.length === 2 ? 'couple' : 'single', adults, children: [], ...more });
const run = (p: Profile, date = TODAY): HouseholdAssessment[] => assessHousehold(PROGRAMS, situationOn(p, date, TABLES));
const find = (all: HouseholdAssessment[], id: string): HouseholdAssessment => {
  const a = all.find((x) => x.program.id === id);
  if (!a) throw new Error(id);
  return a;
};
const senior = (answers: Answers, income: Record<string, number>): AdultProfile =>
  adult('1956-03-03', { topics: { retirement: true }, income: { income } }, { 'person.alwaysLivedInCanada': true, 'person.oasMonthsDeferredAfter65': 0, 'person.sponsorshipAgreementActive': false, 'person.cppMonthlyEstimateAt65': $(750), 'person.cppStartMonthsBefore65': 0, 'person.cppStartMonthsAfter65': 0, 'person.hasValidCppContribution': true, ...answers });

describe('what someone already receives', () => {
  it('is not called missing, whether they answered yes or entered the income', () => {
    const said = run(home([senior({ 'person.receivesOldAgeSecurity': true, 'person.receivesCppRetirementPension': true }, {})]));
    const entered = run(home([senior({}, { oas: $(9000), cppBenefits: $(9000), gis: $(2000) })]));
    for (const id of ['old-age-security-pension', 'cpp-retirement-pension']) {
      expect(find(said, id)).toMatchObject({ receiving: true, inIncome: false });
      expect(find(entered, id)).toMatchObject({ receiving: true, inIncome: true });
    }
    expect(householdTotal(entered).counted).not.toContain('old-age-security-pension');
  });
  it('does not hide an unclaimed GIS', () => {
    const all = run(home([senior({ 'person.receivesOldAgeSecurity': true, 'person.receivesCppRetirementPension': true }, { oas: $(9000), cppBenefits: $(4000) })]));
    expect(find(all, 'guaranteed-income-supplement').outcome).toBe('likely');
    expect(householdTotal(all).counted).toContain('guaranteed-income-supplement');
  });
  it('is assumed only for people who are likely eligible', () => {
    const away = run(home([adult('1990-01-01', { income: { jobs: [{ province: 'on', pay: $(15600) }] } }, { 'person.residency': 'outside' })]));
    expect(find(away, 'canada-groceries-essentials-benefit').receiving).toBe(false);
  });
  it('leaves the total once it is marked as claimed or received', () => {
    const p = home([adult('1990-01-01', { income: { jobs: [{ province: 'on', pay: $(30000) }] } }, { 'person.filedLatestReturn': false })], { children: [{ birthDate: '2022-01-01', custody: 'full', answers: { 'child.hasDisabilityTaxCredit': false } }] });
    const before = householdTotal(run(p));
    expect(before.counted).toContain('canada-child-benefit');
    for (const claim of ['claimed', 'receiving'] as const) expect(householdTotal(run({ ...p, claims: { 'canada-child-benefit': claim } })).counted).not.toContain('canada-child-benefit');
  });
});

describe('topics turned down', () => {
  it('are open again when age, a death or a child says they matter', () => {
    const older = run(home([adult('1960-06-01')]));
    expect(find(older, 'old-age-security-pension').outcome).toBe('needs-info');
    expect(find(run(home([adult('1970-06-01')], { relationship: 'widowed' })), 'cpp-survivors-pension').outcome).toBe('needs-info');
    const parent = run(home([adult('1995-06-01')], { children: [{ birthDate: '2022-06-01', custody: 'full', answers: { 'child.hasDisabilityTaxCredit': false } }] }));
    expect(find(parent, 'canada-learning-bond').outcome).not.toBe('not-eligible');
    expect(find(run(home([adult('1990-06-01')])), 'old-age-security-pension').outcome).toBe('not-eligible');
  });
  it('switch off answers given earlier', () => {
    const p = home([adult('1980-01-01', {}, { 'person.hasDisabilityTaxCredit': true, 'person.unionOrProfessionalDuesPaid': $(1000) })]);
    const { household } = situationOn(p, TODAY, TABLES);
    expect(household?.adults[0]).toMatchObject({ disability: false, deductions: { otherEmploymentCosts: 0 } });
  });
});

describe('income years', () => {
  it('never takes this year’s OAS from an earlier year’s net income', () => {
    const p = (more: Answers): Profile => {
      const a = senior({ 'person.receivesOldAgeSecurity': true, ...more }, { oas: $(8900), pension: $(16000) });
      return home([{ ...a, birthDate: '1961-03-03', assessed: { '2025': { net: $(25000) } } }]);
    };
    // Turned 65 in 2026, so 2025 had no OAS. The limit is 23,208.
    expect(find(run(p({ 'person.workIncomeOnNotice': 0, 'person.oasOnNotice': 0 })), 'guaranteed-income-supplement').outcome).toBe('not-eligible');
    const open = find(run(p({})), 'guaranteed-income-supplement');
    expect(open.ask).toContainEqual({ need: 'question', input: 'person.workIncomeOnNotice', adult: 0 });
  });
  it('names the year that is missing, and flags gross income taken from another year', () => {
    const p = home([adult('1990-01-01', { assessed: { '2025': { net: $(90000) } } })]);
    expect(find(run(p, '2027-02-01'), 'canada-groceries-essentials-benefit').incomeYear).toBe(2025);
    const grant = PROGRAMS.find((x) => x.inputsNeeded.includes('family.grossIncome') && x.incomeYearUsed === 'previous');
    if (!grant) throw new Error('no program uses gross income');
    expect(usesEstimatedIncome(situationOn(p, TODAY, TABLES), grant)).toBe(true);
  });
});

it('single payments are kept out of the yearly total', () => {
  const all = run(home([adult('1990-01-01')]));
  const rebate = all.map((a): HouseholdAssessment => (a.program.type === 'rebate' ? { ...a, outcome: 'likely', value: { kind: 'exact', cents: 100, period: 'once' }, yearly: { minCents: 100, maxCents: 100 } } : { ...a, outcome: 'not-eligible' }));
  const total = householdTotal(rebate);
  expect(total.onceMaxCents).toBeGreaterThan(0);
  expect(total.maxCents).toBe(0);
});

it('a claim stays with its child when another child is removed', () => {
  const kids = [{ id: 'x', birthDate: '2020-01-01', custody: 'full' as const }, { id: 'y', birthDate: '2022-01-01', custody: 'full' as const }];
  const p = home([adult('1990-01-01')], { children: kids, claims: { 'canada-learning-bond:cx': 'receiving' } });
  const bond = (q: Profile): boolean[] => run(q).filter((a) => a.program.id === 'canada-learning-bond').map((a) => a.receiving);
  expect(bond(p)).toEqual([true, false]);
  expect(bond({ ...p, children: kids.slice(1) })).toEqual([false]);
});
