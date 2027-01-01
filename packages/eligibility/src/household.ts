import type { Program } from '@charles/data-schema';
import { type Adult, type Dependant, Exact, type Household, type HouseholdResult, type IncomeKind, type Province, type Table, calculateYear } from '@charles/tax-engine';
import { type Assessment, type Change, type Unclaimed, assess, unclaimedTotal } from './programs.ts';
import { QUESTIONS, type Question, type TopicId, answerWhenNotApplicable, topicState } from './questions.ts';
import { type Answer, type Answers, type Explanation, calculate, explain } from './rules.ts';

export type Relationship = 'single' | 'couple' | 'separated' | 'divorced' | 'widowed';
/** Share of the child's time in this home: over 60%, 40% to 60%, or less than 40%. */
export type Custody = 'full' | 'shared' | 'less';
/** What the user said about a program. Left out: nothing said yet. */
export type Claim = 'receiving' | 'not-receiving' | 'claimed' | 'not-for-me';

export interface AdultProfile {
  birthDate: string;
  /** This year's expected income. Left out: not entered yet. */
  income?: Omit<Adult, 'birthDate' | 'disability' | 'infirm'>;
  /** From notices of assessment, by tax year: line 23600 (net) and line 15000 (total). */
  assessed?: Record<string, { net: number; total?: number }>;
  /** Topics chosen (true) or turned down (false) in "What applies to you?". Left out: not asked yet. */
  topics?: Partial<Record<TopicId, boolean>>;
  answers?: Answers;
}
export interface ChildProfile {
  /** Keeps claims with the right child when another is removed. Left out: the position is used. */
  id?: string;
  birthDate: string;
  custody: Custody;
  answers?: Answers;
}
export interface Profile {
  province: Province;
  relationship: Relationship;
  adults: [AdultProfile] | [AdultProfile, AdultProfile];
  children: ChildProfile[];
  /** Answers about the whole household: inputs that start with household, family or couple. */
  answers?: Answers;
  claims?: Record<string, Claim>;
}
/** Published tax tables by year. The latest year not after the date is used. */
/** `others` holds the provinces and territories that are worked out by the shorter payroll formula. */
export type Tables = Record<string, { federal: Table; ontario: Table | null; others?: Partial<Record<Province, Table>> }>;

/** Input names that stand for something the user enters elsewhere, not for a question. */
export type Missing = { need: 'income'; adult: number } | { need: 'question'; input: string; adult?: number; child?: number };

const BY_INPUT = new Map(QUESTIONS.map((q) => [q.input, q]));
const yearOf = (date: string): number => Number(date.slice(0, 4));
const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);

export function ageOn(birthDate: string, date: string): number {
  return yearOf(date) - yearOf(birthDate) - (date.slice(5) < birthDate.slice(5) ? 1 : 0);
}

/** Someone born later than the date is not part of the household yet. */
const bornBy = (date: string) => (c: ChildProfile): boolean => c.birthDate <= date;

/** The adult's topics, except that one turned down is open again when what we already know says it matters. */
export function topicsOn(profile: Profile, adult: AdultProfile, date: string): NonNullable<AdultProfile['topics']> {
  const matters: Partial<Record<TopicId, boolean>> = {
    retirement: ageOn(adult.birthDate, date) >= 59,
    loss: profile.relationship === 'widowed',
    children: profile.children.some((c) => ageOn(c.birthDate, date) < 18),
  };
  return Object.fromEntries(Object.entries(adult.topics ?? {}).filter(([id, on]) => on || !matters[id as TopicId]));
}
const reopened = (profile: Profile, date: string): Profile => ({ ...profile, adults: profile.adults.map((a) => ({ ...a, topics: topicsOn(profile, a, date) })) as Profile['adults'] });

/** What the user said, or what turning down its topic says. Undefined when nobody has asked. */
function raw(question: Question, answers: Answers | undefined, topics: AdultProfile['topics']): Answer | undefined {
  return topicState(question, topics) === false ? answerWhenNotApplicable(question) : answers?.[question.input];
}
const said = (input: string, adult: AdultProfile): Answer | undefined => {
  const question = BY_INPUT.get(input);
  return question && raw(question, adult.answers, adult.topics);
};
const amount = (answer: Answer | undefined): number => (typeof answer === 'number' ? answer : 0);

/** A topic is off for the household only when every adult turned it down. */
function householdTopics(profile: Profile): NonNullable<AdultProfile['topics']> {
  const out: NonNullable<AdultProfile['topics']> = {};
  for (const { topic } of QUESTIONS) {
    const each = profile.adults.map((a) => a.topics?.[topic]);
    if (each.some((t) => t === true)) out[topic] = true;
    else if (each.every((t) => t === false)) out[topic] = false;
  }
  return out;
}
function about(input: string, profile: Profile): Answer | undefined {
  const question = BY_INPUT.get(input);
  return question && raw(question, profile.answers, householdTopics(profile));
}

const RELATION: Record<string, Dependant['relation'] | undefined> = {
  parent: 'parent', grandparent: 'grandparent', child: 'grandchild', grandchild: 'grandchild', sibling: 'sibling', 'aunt-uncle': 'other', 'niece-nephew': 'other',
};

/** The same household as the tax engine sees it. Null until every adult's income is entered. */
export function taxHousehold(profile: Profile, date: string): Household | null {
  const year = yearOf(date);
  if (profile.adults.some((a) => !a.income)) return null;
  const adults = profile.adults.map((a, i): Adult => {
    const partner = profile.adults[1 - i];
    const loanCounts = said('person.hasGovernmentStudentLoan', a) === true && said('person.studentLoanWasRefinancedWithOtherDebt', a) !== true;
    const dues = amount(said('person.unionOrProfessionalDuesPaid', a));
    const entered = a.income ?? {};
    const inPay = sum((entered.jobs ?? []).map((j) => j.unionDues ?? 0));
    return {
      tuition: amount(said('person.eligibleTuitionFees', a)),
      studentLoanInterest: loanCounts ? amount(said('person.studentLoanInterestPaidUnclaimed', a)) : 0,
      fullTimeStudent: said('person.fullTimeStudentOver13Weeks', a) === true,
      ...entered,
      deductions: {
        supportPaid: said('person.supportUnderCourtOrderOrWrittenAgreement', a) === true ? amount(said('person.deductibleSpousalSupportPaid', a)) : 0,
        investmentCosts: amount(said('person.investmentCarryingChargesPaid', a)),
        otherEmploymentCosts: Math.max(0, dues - inPay),
        ...entered.deductions,
      },
      birthDate: a.birthDate,
      disability: said('person.hasDisabilityTaxCredit', a) === true,
      infirm: partner ? said('partner.dependsOnPersonDueToInfirmity', partner) === true : false,
    };
  });
  const care = amount(about('family.unreimbursedChildCareExpenses', profile));
  const home = profile.children.filter((c) => c.custody !== 'less' && yearOf(c.birthDate) <= year);
  const payer = home.findIndex((c) => year - yearOf(c.birthDate) <= 16);
  const elsewhere = about('household.someoneElseClaimsEligibleDependant', profile) === true;
  const dependants = profile.adults.flatMap((a): Dependant[] => {
    const relation = RELATION[String(said('person.relationshipToPersonSupported', a) ?? '')];
    const counts = said('person.supportsPersonWithInfirmity', a) === true && amount(said('person.ageOfPersonSupported', a)) >= 18 && said('person.personSupportedLivedInCanadaThisYear', a) !== false;
    return relation && counts
      ? [{ relation, netIncome: amount(said('person.netIncomeOfPersonSupported', a)), livesWithYou: said('person.personSupportedLivesWithYou', a) === true }]
      : [];
  });
  return {
    residence: profile.province,
    adults: adults as Household['adults'],
    children: home.map((c, i) => ({
      birthDate: c.birthDate,
      disability: c.answers?.['child.hasDisabilityTaxCredit'] === true,
      childcare: i === payer ? care : 0,
      claimAsDependant: !elsewhere,
    })),
    dependants,
    medicalExpenses: amount(about('family.unreimbursedMedicalExpenses', profile)),
    donations: Math.max(...profile.adults.map((a) => amount(said('person.eligibleDonations', a)))),
  };
}

function tablesFor(tables: Tables, date: string): Tables[string] & { year: number } {
  const year = Object.keys(tables).map(Number).filter((y) => y <= yearOf(date)).sort((a, b) => b - a)[0];
  const found = year === undefined ? undefined : tables[String(year)];
  if (year === undefined || !found) throw new Error(`No tax tables for ${date}`);
  return { ...found, year };
}

export function estimateTax(profile: Profile, date: string, tables: Tables): HouseholdResult | null {
  const { federal, ontario, others } = tablesFor(tables, date);
  const household = taxHousehold(profile, date);
  return household && calculateYear(household, federal, ontario, others?.[household.residence] ?? null);
}

/** Everything about the household on one date that does not depend on which program is being checked. */
export interface Situation {
  profile: Profile;
  date: string;
  tax: HouseholdResult | null;
  federal: Table;
  ontario: Table | null;
  household: Household | null;
  /** Set once the first pass has found who is likely to get the Guaranteed Income Supplement. */
  gis?: boolean[];
  /** Which adults are likely eligible for the Allowance. The partner's supplement is lower when it is paid. */
  allowance?: boolean[];
}
export function situationOn(entered: Profile, date: string, tables: Tables): Situation {
  const profile = reopened(entered, date);
  const { federal, ontario, others } = tablesFor(tables, date);
  const household = taxHousehold(profile, date);
  return { profile, date, federal, ontario, household, tax: household && calculateYear(household, federal, ontario, others?.[household.residence] ?? null) };
}

/** The tax year a program looks at. Payments from January to June use the return from two years before. */
export function incomeYear(used: Program['incomeYearUsed'], date: string): number {
  const year = yearOf(date);
  if (used === 'previous') return year - 1;
  if (used === 'two-years-before') return year - 2;
  if (used === 'benefit-year') return date.slice(5) < '07-01' ? year - 2 : year - 1;
  return year;
}

/** The lines of the return a tax claim goes on: from the official steps in its record, or from the tax estimate. */
export function returnLines(program: Program): string[] {
  const other = OTHER_CLAIM_LINES[program.id] ?? [];
  const steps = (program.claim?.steps ?? []).flatMap((s) => [...s.en.matchAll(/\blines? (\d{5})\b/gi)].map((m) => m[1] ?? '')).filter((line) => !other.includes(line));
  return [...new Set(steps.length > 0 ? steps : (CREDIT_LINES[program.id] ?? []))];
}

/** Lines that a program's steps mention but that belong to another claim, which has to be made first. They are not where this program is entered. */
const OTHER_CLAIM_LINES: Record<string, string[] | undefined> = {
  'ontario-child-care-tax-credit': ['21400'], 'ontario-community-food-program-donation-credit': ['58969'], 'ontario-fertility-treatment-tax-credit': ['58689'],
};

/** CRA line that holds each credit in the tax estimate, so its worth can be compared with the tax owed without it. */
const CREDIT_LINES: Record<string, string[] | undefined> = {
  'basic-personal-amount': ['30000'], 'age-amount-credit': ['30100'], 'spouse-or-partner-credit': ['30300', '30425'], 'eligible-dependant-credit': ['30400'],
  'canada-caregiver-credit': ['30425', '30450', '30500'], 'canada-employment-credit': ['31260'], 'home-buyers-amount': ['31270'], 'pension-income-credit': ['31400'],
  'disability-tax-credit': ['31600', '31800'], 'student-loan-interest-credit': ['31900'], 'tuition-tax-credit': ['32300'], 'medical-expense-tax-credit': ['33200'],
};
const ONTARIO_CREDIT_LINES: Record<string, string[] | undefined> = {
  'ontario-age-amount': ['58080'], 'ontario-spouse-or-partner-amount': ['58120'], 'ontario-eligible-dependant-amount': ['58160'], 'ontario-caregiver-amount': ['58185'],
  'ontario-pension-income-amount': ['58360'], 'ontario-disability-amount': ['58440', '58480'], 'ontario-medical-expense-credit': ['58769'],
};

/** Ontario tax that would be owed without this credit, before surtax. The Ontario tax reduction already covers low amounts. */
function ontarioTaxBefore(s: Situation, result: HouseholdResult['adults'][number], program: Program, ownIfNotOnForm: number): number {
  if (result.ontarioReductionBase === null || !s.ontario) return 0;
  const line = (name: string): number => result.lines.find((l) => l.line === name)?.cents ?? 0;
  const lines = ONTARIO_CREDIT_LINES[program.id];
  const own = lines ? Exact.of(sum(lines.map(line))).times(s.ontario.lowestRate).round() : program.id === 'ontario-basic-personal-amount' ? Exact.of(s.ontario.cents('basic-personal')).times(s.ontario.lowestRate).round() : ownIfNotOnForm;
  const before = Math.max(0, s.ontario.bracketTax(result.taxableIncome) - line('61520') - (line('61500') - own));
  return before - Math.min(before, Math.max(0, result.ontarioReductionBase - before));
}

function taxAnswers(s: Situation, i: number, program: Program): Answers {
  const result = s.tax?.adults[i];
  if (!result) return {};
  const line = (name: string): number => result.lines.find((l) => l.line === name)?.cents ?? 0;
  const gross = s.federal.bracketTax(result.taxableIncome) - line('40425');
  const lines = CREDIT_LINES[program.id];
  const own = program.id === 'charitable-donation-credit' ? line('34900') : lines ? Exact.of(sum(lines.map(line))).times(s.federal.lowestRate).round() : 0;
  const partner = s.tax?.adults[1 - i];
  const adult = s.profile.adults[i];
  const gifts = line('34900') > 0 && adult ? amount(said('person.eligibleDonations', adult)) : 0;
  const ontarioOwn = !s.ontario ? 0 : program.id === 'ontario-charitable-donation-credit'
    ? Exact.of(Math.min(gifts, 20_000)).times(s.ontario.lowestRate).round() + Exact.of(Math.max(0, gifts - 20_000)).times(s.ontario.rate('donation-rate')).round()
    : program.id === 'ontario-student-loan-interest-credit' ? Exact.of(line('31900')).times(s.ontario.lowestRate).round() : 0;
  const amounts = Exact.of(line('35000') - line('34900') - line('34990')).over(s.federal.lowestRate).round();
  return {
    'person.taxableIncome': result.taxableIncome,
    'person.nonRefundableCreditAmounts': amounts,
    'person.basicPersonalAmount': line('30000'),
    'person.federalTaxBeforeThisCredit': Math.max(0, gross - (line('35000') - own)),
    'person.ontarioTaxBeforeThisCredit': ontarioTaxBefore(s, result, program, ontarioOwn),
    'person.ontarioTaxReduction': line('ontario-tax-reduction'),
    'person.allowedMedicalAndDisabilitySupportExpenses': line('33200') + amount(s.profile.adults[i] && said('person.unreimbursedDisabilitySupportExpenses', s.profile.adults[i])),
    'partner.hasUnusedTransferableCredits': partner !== undefined && line('32600') > 0,
  };
}

/**
 * Income for OAS benefits: net income without OAS and GIS, less the exempt part of work income. Each part must come from
 * the same year as the net income, so a figure from a notice of assessment needs that year's OAS and work income too.
 */
function oasIncome(s: Situation, i: number, net: number, year: number): number | undefined {
  const { federal: f } = s;
  const adult = s.household?.adults[i];
  const person = s.profile.adults[i];
  let pension = (adult?.income?.oas ?? 0) + (adult?.income?.gis ?? 0);
  let pay = sum((adult?.jobs ?? []).map((j) => j.pay)) + (adult?.income?.tips ?? 0) + Math.max(0, adult?.selfEmployment ?? 0);
  if (person?.assessed?.[String(year)]) {
    const [work, received] = [person.answers?.['person.workIncomeOnNotice'], year - yearOf(person.birthDate) < 60 ? 0 : person.answers?.['person.oasOnNotice']];
    if (typeof work !== 'number' || typeof received !== 'number') return undefined;
    [pay, pension] = [work, received];
  }
  const full = Math.min(pay, f.cents('gis-exempt-earnings'));
  const half = Exact.of(Math.max(0, Math.min(pay, f.cents('gis-half-exempt-limit')) - full)).times(Exact.rate('0.5')).round();
  return Math.max(0, net - pension - full - half);
}

type Mutable = Record<string, Answer | undefined>;

/** Answers that are the same for many programs, kept only while one household is assessed. */
const reused = new WeakMap<Situation, Map<string, Mutable>>();
function once(s: Situation, key: string, work: () => Mutable): Readonly<Mutable> {
  const kept = reused.get(s);
  const found = kept?.get(key);
  if (found) return found;
  const made = work();
  kept?.set(key, made);
  return made;
}
const HOUSEHOLD_QUESTIONS = QUESTIONS.filter((q) => /^(household|family|couple)\./.test(q.input));
const CHILD_QUESTIONS = QUESTIONS.filter((q) => q.input.startsWith('child.'));
const answersTo = (questions: readonly Question[], answers: Answers | undefined, topics: AdultProfile['topics']): Mutable => Object.fromEntries(questions.map((q) => [q.input, raw(q, answers, topics)]));

/** One adult's answers, given or worked out, named as the "person." inputs. */
function personAnswers(s: Situation, i: number, used: Program['incomeYearUsed']): Mutable {
  const { profile, date } = s;
  const adult = profile.adults[i];
  if (!adult) throw new Error(`No adult ${String(i)}`);
  const year = yearOf(date);
  const out: Mutable = {};
  for (const q of QUESTIONS) if (q.input.startsWith('person.') || q.input.startsWith('partner.')) out[q.input] = raw(q, adult.answers, adult.topics);

  const age = ageOn(adult.birthDate, date);
  const couple = profile.adults.length === 2;
  const kids = profile.children.filter(bornBy(date)).filter((c) => c.custody !== 'less');
  const residency = out['person.residency'];
  const status = out['person.immigrationStatus'];
  const known = <T extends Answer>(from: Answer | undefined, make: (answer: Answer) => T): T | undefined => (from === undefined ? undefined : make(from));
  Object.assign(out, {
    'person.age': age,
    'person.ageAtYearEnd': year - yearOf(adult.birthDate),
    'person.ageAtEndOfIncomeYear': incomeYear(used, date) - yearOf(adult.birthDate),
    'person.province': profile.province,
    'person.livesInCanada': known(residency, (r) => r !== 'outside'),
    'person.isResidentForTax': known(residency, (r) => r !== 'outside'),
    'person.isResidentAllYear': known(residency, (r) => r === 'all-year'),
    'person.isCitizenOrLegalResident': known(status, (x) => x !== 'other'),
    'person.yearsInCanadaSince18': out['person.alwaysLivedInCanada'] === true ? Math.max(0, age - 18) : out['person.yearsInCanadaSince18'],
    'person.eiClaimStartYear': year,
    'person.hasPartner': couple,
    'person.supportedPartnerDuringYear': couple,
    'person.withoutSupportingPartnerAtSomeTimeInYear': !couple,
    'person.hasOrHadPartner': profile.relationship !== 'single',
    'person.livesWithOwnChild': kids.some((c) => ageOn(c.birthDate, date) < 19),
    'person.hasDependantUnder19': kids.some((c) => ageOn(c.birthDate, date) < 19),
    'person.isOrWasParentLivingWithChild': kids.length > 0,
    'person.livesWithChildAtLeast40Percent': kids.length > 0,
    // One parent claims for the home, and each family program is checked once for the home.
    'person.isPrimaryCaregiver': kids.length > 0,
  } satisfies Mutable);
  if (profile.relationship === 'widowed') out['person.partnerDied'] = true;
  if (age < 65) Object.assign(out, { 'person.receivesOldAgeSecurity': false, 'person.receivesGuaranteedIncomeSupplement': false, 'person.oasMonthsDeferredAfter65': 0 });
  if (age < 60 || age > 64) out['person.receivesAllowance'] = false;
  // Nobody has a sponsorship in effect after living here all their life.
  if (out['person.alwaysLivedInCanada'] === true) out['person.sponsorshipAgreementActive'] = false;

  // The person claimed on line 30400: a child at home first, or else a relative who depends on this adult.
  const child = kids.filter((c) => year - yearOf(c.birthDate) < 18).sort((a, b) => (a.birthDate < b.birthDate ? 1 : -1))[0];
  const relative = String(out['person.relationshipToPersonSupported'] ?? 'none');
  if (child) {
    Object.assign(out, {
      'person.livedWithAndSupportedDependantInOwnHome': true, 'person.eligibleDependantRelationship': 'child', 'person.eligibleDependantAge': year - yearOf(child.birthDate),
      'person.eligibleDependantHasInfirmity': child.answers?.['child.hasDisabilityTaxCredit'] === true, 'person.eligibleDependantLivesInCanada': true, 'person.eligibleDependantNetIncome': 0,
    } satisfies Mutable);
  } else if (out['person.supportsPersonWithInfirmity'] === undefined) {
    // Not asked yet, so nothing is known about a dependant.
  } else {
    const supports = out['person.supportsPersonWithInfirmity'] === true && relative !== 'partner';
    Object.assign(out, {
      'person.livedWithAndSupportedDependantInOwnHome': supports ? out['person.personSupportedLivesWithYou'] : false,
      'person.eligibleDependantRelationship': relative, 'person.eligibleDependantAge': out['person.ageOfPersonSupported'], 'person.eligibleDependantHasInfirmity': supports,
      'person.eligibleDependantLivesInCanada': out['person.personSupportedLivedInCanadaThisYear'], 'person.eligibleDependantNetIncome': out['person.netIncomeOfPersonSupported'],
    } satisfies Mutable);
  }

  const taxed = s.household?.adults[i];
  if (adult.income) {
    const jobs = adult.income.jobs ?? [];
    const pay = sum(jobs.map((j) => j.pay)) + (adult.income.income?.tips ?? 0);
    const self = adult.income.selfEmployment ?? 0;
    const insured = sum(jobs.filter((j) => !j.eiExempt).map((j) => j.pay));
    const weekly = amount(out['person.usualWeeklyPay']);
    const working = pay + (adult.income.income?.taxableScholarships ?? 0) + Math.max(0, self);
    Object.assign(out, {
      'person.employmentIncome': pay,
      'person.workingIncome': working,
      'person.earnedIncome': working + (adult.income.income?.cppDisability ?? 0),
      'person.netEmploymentAndSelfEmploymentIncome': Math.max(0, pay - sum(jobs.map((j) => (j.retirementPlan ?? 0) + (j.unionDues ?? 0))) - (taxed?.deductions?.otherEmploymentCosts ?? 0)) + Math.max(0, self),
      'person.averageInsurableWeeklyEarnings': weekly > 0 ? weekly : insured > 0 ? Exact.of(insured).over(Exact.of(52)).round() : undefined,
      'person.netSelfEmployedEarningsLastYear': Math.max(0, self),
    } satisfies Mutable);
  }
  const target = incomeYear(used, date);
  const net = netFor(s, i, target);
  if (net !== undefined) Object.assign(out, { 'person.netIncome': net, 'person.netWorldIncome': net, 'person.incomeForOasBenefits': oasIncome(s, i, net, target) } satisfies Mutable);
  return out;
}

/** Net income for a year: from the notice of assessment when entered, or else this year's estimate. */
function netFor(s: Situation, i: number, year: number): number | undefined {
  return s.profile.adults[i]?.assessed?.[String(year)]?.net ?? s.tax?.adults[i]?.netIncome;
}
function totalFor(s: Situation, i: number, year: number): number | undefined {
  const entered = s.profile.adults[i]?.assessed?.[String(year)];
  if (entered?.total !== undefined) return entered.total;
  const now = s.tax?.adults[i]?.totalIncome;
  // Total income is never below net income, so a net figure still sets a floor.
  return entered ? Math.max(entered.net, now ?? 0) : now;
}
/** True when a program's income year has no entered figure, so its result rests on this year's estimate. */
export function usesEstimatedIncome(s: Situation, program: Program): boolean {
  const year = incomeYear(program.incomeYearUsed, s.date);
  const gross = program.inputsNeeded.includes('family.grossIncome');
  return program.incomeYearUsed !== null && year !== yearOf(s.date) && s.profile.adults.some((a) => {
    const entered = a.assessed?.[String(year)];
    return entered === undefined || (gross && entered.total === undefined);
  });
}

const addAll = (values: (number | undefined)[]): number | undefined => (values.every((v) => v !== undefined) ? sum(values) : undefined);

export interface Subject {
  adult: number;
  child?: number;
}

/** Every input a program may use, for one adult (and one child), on the situation's date. */
export function answersFor(s: Situation, program: Program, { adult: i, child }: Subject, custody: readonly Custody[] = ['full', 'shared']): Answers {
  const { profile, date } = s;
  const year = yearOf(date);
  const used = program.incomeYearUsed;
  const target = incomeYear(used, date);
  const people = profile.adults.map((_, k) => once(s, `adult ${String(k)} ${String(used)}`, () => personAnswers(s, k, used)));
  const me = people[i];
  if (!me) throw new Error(`No adult ${String(i)}`);
  const other = people[1 - i];
  const out: Mutable = { ...me, ...taxAnswers(s, i, program), ...once(s, 'household', () => answersTo(HOUSEHOLD_QUESTIONS, profile.answers, householdTopics(profile))) };

  // Children in care are paid for through another allowance.
  const kids = profile.children.filter(bornBy(date)).filter((c) => custody.includes(c.custody) && c.answers?.['child.receivesSpecialAllowance'] !== true);
  const under = (limit: number): number => kids.filter((c) => ageOn(c.birthDate, date) < limit).length;
  const disabled = (c: ChildProfile): boolean => c.answers?.['child.hasDisabilityTaxCredit'] === true;
  const disabilityUnknown = kids.some((c) => ageOn(c.birthDate, date) < 18 && c.answers?.['child.hasDisabilityTaxCredit'] === undefined);
  const net = addAll(profile.adults.map((_, k) => netFor(s, k, target)));
  const parentsCount = me['person.studentAidCountsParents'] === true;
  const work = addAll(people.map((p) => p['person.workingIncome'] as number | undefined));
  const every = (input: string): boolean | undefined => {
    const each = people.map((p) => p[input]);
    return each.includes(false) ? false : each.includes(undefined) ? undefined : true;
  };
  Object.assign(out, {
    'household.hasPartner': profile.adults.length === 2,
    'household.adultsFiledLatestReturn': every('person.filedLatestReturn'),
    'household.adultsAreResidentsForTax': every('person.isResidentForTax'),
    'household.childrenCountedForLearningBond': under(18),
    'couple.residentInCanadaAtYearEnd': every('person.livesInCanada'),
    'couple.separatedAtYearEnd': profile.adults.length === 1,
    'family.size': parentsCount ? me['person.parentsFamilySize'] : profile.adults.length + kids.length,
    'family.grossIncome': parentsCount ? me['person.parentsGrossIncome'] : addAll(profile.adults.map((_, k) => totalFor(s, k, target))),
    'family.adjustedNetIncome': net,
    'family.incomeForOasBenefits': addAll(people.map((p) => p['person.incomeForOasBenefits'] as number | undefined)),
    'family.workingIncome': work,
    'family.childrenUnder6': under(6),
    'family.children6To17': under(18) - under(6),
    'family.childrenUnder18': under(18),
    'family.childrenUnder19': under(19),
    'family.childrenUnder19AfterFirst': Math.max(0, under(19) - 1),
    'family.childrenUnder16DuringYear': kids.filter((c) => year - yearOf(c.birthDate) <= 16).length,
    'family.childrenWithDisabilityCredit': disabilityUnknown ? undefined : kids.filter((c) => ageOn(c.birthDate, date) < 18 && disabled(c)).length,
    'family.dependantsUnder12OrWithDisability': kids.filter((c) => ageOn(c.birthDate, date) < 12 || disabled(c)).length,
    // Household counts leave these children out, so the exclusion applies only when nobody else is left.
    'child.childrensSpecialAllowancePaid': kids.length === 0 && profile.children.some((c) => c.answers?.['child.receivesSpecialAllowance'] === true),
  } satisfies Mutable);

  const mine = (input: string): Answer | undefined => other?.[input];
  Object.assign(
    out,
    other
      ? {
          'partner.immigrationStatus': mine('person.immigrationStatus'), 'partner.age': mine('person.age'), 'partner.ageAtEndOfIncomeYear': mine('person.ageAtEndOfIncomeYear'),
          'partner.netIncome': mine('person.netIncome'),
          'partner.receivesOldAgeSecurity': mine('person.receivesOldAgeSecurity'),
          'partner.receivesAllowance': mine('person.receivesAllowance'),
          'partner.sponsorshipAgreementActive': mine('person.sponsorshipAgreementActive'),
          'partner.eligibleForAllowance': s.allowance?.[1 - i] === true,
          'partner.eligibleForGis': s.gis?.[1 - i] === true ? true : mine('person.receivesGuaranteedIncomeSupplement'),
        }
      : {
          'partner.immigrationStatus': 'none', 'partner.age': 0, 'partner.ageAtEndOfIncomeYear': 0, 'partner.hasNotAppliedForOwnCppPension': false, 'partner.netIncome': 0, 'partner.receivesOldAgeSecurity': false, 'partner.receivesAllowance': false,
          'partner.sponsorshipAgreementActive': false, 'partner.eligibleForGis': false, 'partner.eligibleForAllowance': false, 'partner.dependsOnPersonDueToInfirmity': false,
        },
  );

  const kid = child === undefined ? undefined : profile.children[child];
  if (kid) {
    Object.assign(out, once(s, `child ${String(child)}`, () => answersTo(CHILD_QUESTIONS, kid.answers, householdTopics(profile))), {
      'child.age': ageOn(kid.birthDate, date), 'child.ageAtYearEnd': year - yearOf(kid.birthDate), 'child.birthDate': kid.birthDate,
      'child.isResidentOfCanada': me['person.livesInCanada'],
    } satisfies Mutable);
  }
  return out;
}

/** What to ask for when a worked-out input is missing. Anything not listed is asked by its own name. */
const ASK: Record<string, string> = {
  'person.livesInCanada': 'person.residency', 'person.isResidentForTax': 'person.residency', 'person.isResidentAllYear': 'person.residency', 'child.isResidentOfCanada': 'person.residency',
  'household.adultsAreResidentsForTax': 'person.residency', 'couple.residentInCanadaAtYearEnd': 'person.residency', 'person.isCitizenOrLegalResident': 'person.immigrationStatus',
  'household.adultsFiledLatestReturn': 'person.filedLatestReturn', 'family.childrenWithDisabilityCredit': 'child.hasDisabilityTaxCredit',
  'person.livedWithAndSupportedDependantInOwnHome': 'person.supportsPersonWithInfirmity', 'person.eligibleDependantRelationship': 'person.supportsPersonWithInfirmity',
  'person.eligibleDependantHasInfirmity': 'person.supportsPersonWithInfirmity', 'person.eligibleDependantAge': 'person.ageOfPersonSupported',
  'person.eligibleDependantLivesInCanada': 'person.personSupportedLivedInCanadaThisYear', 'person.eligibleDependantNetIncome': 'person.netIncomeOfPersonSupported',
  'partner.eligibleForGis': 'partner.receivesGuaranteedIncomeSupplement',
  'family.size': 'person.parentsFamilySize', 'person.averageInsurableWeeklyEarnings': 'person.usualWeeklyPay',
};
const EVERY_ADULT = new Set(['household.adultsFiledLatestReturn', 'household.adultsAreResidentsForTax', 'couple.residentInCanadaAtYearEnd']);

/** Turns an unanswered input into the thing the user would enter. */
export function whatToAsk(input: string, profile: Profile, { adult, child }: Subject): Missing[] {
  if (input.endsWith('.incomeForOasBenefits')) {
    const adults = input.startsWith('family.') ? profile.adults.map((_, k) => k) : [adult];
    const ask = adults.flatMap((k): Missing[] => {
      const a = profile.adults[k];
      if (!a?.assessed || Object.keys(a.assessed).length === 0) return a?.income ? [] : [{ need: 'income', adult: k }];
      return ['person.workIncomeOnNotice', 'person.oasOnNotice'].filter((q) => a.answers?.[q] === undefined).map((q) => ({ need: 'question', input: q, adult: k }));
    });
    if (ask.length > 0) return ask;
  }
  if (EVERY_ADULT.has(input)) return profile.adults.map((_, k) => ({ need: 'question', input: ASK[input] ?? input, adult: k }));
  const asked = ASK[input] ?? input;
  if (asked === 'child.hasDisabilityTaxCredit') return profile.children.map((_, k) => ({ need: 'question', input: asked, child: k }));
  if (BY_INPUT.has(asked) && input !== 'person.yearsInCanadaSince18') {
    if (asked.startsWith('child.')) return [{ need: 'question', input: asked, ...(child === undefined ? {} : { child }) }];
    return [asked.startsWith('person.') || asked.startsWith('partner.') ? { need: 'question', input: asked, adult } : { need: 'question', input: asked }];
  }
  if (input === 'person.yearsInCanadaSince18') return [{ need: 'question', input: 'person.alwaysLivedInCanada', adult }, { need: 'question', input, adult }];
  const mirrored = asked.replace('partner.', 'person.');
  if (asked.startsWith('partner.') && BY_INPUT.has(mirrored)) return [{ need: 'question', input: mirrored, adult: 1 - adult }];
  return profile.adults.flatMap((a, k): Missing[] => (a.income ? [] : [{ need: 'income', adult: k }]));
}

export interface HouseholdAssessment extends Assessment {
  key: string;
  subject: Subject;
  /** Receiving it now: said so, or it comes by itself after filing and this adult filed. */
  receiving: boolean;
  claim: Claim | null;
  /** Its payments are in the income the user entered, so they must not be added again. */
  inIncome: boolean;
  /** The tax year its income test looks at. Null when it has none. */
  incomeYear: number | null;
  ask: Missing[];
  /** Rests on this year's estimate because last year's figure was not entered. */
  incomeEstimated: boolean;
  /** Every input as this program saw it. */
  answers: Answers;
}

/** The inputs and steps behind a calculated amount. Null for a published range or when an answer is missing. */
export function explainAmount(a: HouseholdAssessment): Explanation | null {
  const { amount } = a.program;
  if (amount.kind !== 'formula' || a.value.kind !== 'exact') return null;
  const out = explain(amount.formula, a.answers);
  const plain = calculate(amount.formula, a.answers);
  if (!out || !('cents' in plain)) return null;
  const cents = Math.max(0, plain.cents);
  if (cents === a.value.cents) return out;
  // Shared custody pays half. Any other difference comes from the tax estimate, which has its own steps.
  const half = Exact.of(cents).over(Exact.of(2)).round();
  return a.value.cents === half ? { ...out, steps: [...out.steps, { op: 'half', of: cents, cents: half }] } : null;
}

/** Payments the user has already told us about, as an answer or as income. */
const TOLD: Record<string, { answer?: string; income?: IncomeKind[]; ages?: [number, number] } | undefined> = {
  'old-age-security-pension': { answer: 'person.receivesOldAgeSecurity', income: ['oas'] },
  'guaranteed-income-supplement': { answer: 'person.receivesGuaranteedIncomeSupplement', income: ['gis'], ages: [65, 200] },
  allowance: { answer: 'person.receivesAllowance', income: ['gis'], ages: [60, 64] },
  'allowance-for-the-survivor': { income: ['gis'], ages: [60, 64] },
  'cpp-retirement-pension': { answer: 'person.receivesCppRetirementPension', income: ['cppBenefits'], ages: [60, 200] },
  'cpp-disability-benefit': { income: ['cppDisability'] },
  'ei-regular-benefits': { income: ['eiRegular'] },
  ...Object.fromEntries(['ei-adoption-benefits', 'ei-compassionate-care-benefits', 'ei-family-caregiver-benefit-adults', 'ei-family-caregiver-benefit-children', 'ei-maternity-benefits', 'ei-parental-benefits', 'ei-sickness-benefits'].map((id) => [id, { income: ['eiSpecial'] as IncomeKind[] }])),
  'exceptional-incapacity-allowance': { answer: 'person.receivesExceptionalIncapacityAllowance' },
  'war-veterans-allowance': { answer: 'person.receivesWarVeteransAllowance' },
  'veterans-independence-program': { answer: 'person.receivesVeteransIndependenceProgram' },
};
function told(s: Situation, program: Program, adult: AdultProfile | undefined): { receiving: boolean; inIncome: boolean } {
  const from = TOLD[program.id];
  const age = adult ? ageOn(adult.birthDate, s.date) : 0;
  if (!from || !adult || (from.ages && (age < from.ages[0] || age > from.ages[1]))) return { receiving: false, inIncome: false };
  const inIncome = (from.income ?? []).some((kind) => (adult.income?.income?.[kind] ?? 0) > 0);
  return { inIncome, receiving: inIncome || (from.answer !== undefined && said(from.answer, adult) === true) };
}

const RANK = { likely: 3, 'needs-info': 2, 'not-eligible': 1, 'not-available': 0 } as const;
const COUNTS_CHILDREN = /^family\.children/;
/** Each parent who shares custody gets half of what full custody would pay on their own income. */
const HALVED = new Set(['canada-child-benefit', 'child-disability-benefit', 'ontario-child-benefit']);

/** With shared custody the amount lies between counting only full-time children and counting all of them. */
function withSharedCustody(s: Situation, a: Assessment, subject: Subject): Assessment {
  const { value, program } = a;
  if (value.kind !== 'exact' || !s.profile.children.some((c) => c.custody === 'shared') || !program.inputsNeeded.some((n) => COUNTS_CHILDREN.test(n))) return a;
  const full = assess(program, answersFor(s, program, subject, ['full']), s.date).value;
  if (full.kind !== 'exact') return a;
  const onlyShared = !s.profile.children.some((c) => c.custody === 'full');
  if (HALVED.has(program.id) && onlyShared) {
    const half = (cents: number): number => Exact.of(cents).over(Exact.of(2)).round();
    return { ...a, value: { ...value, cents: half(value.cents) }, yearly: a.yearly && { minCents: half(a.yearly.minCents), maxCents: half(a.yearly.maxCents) } };
  }
  if (full.cents === value.cents) return a;
  const [low, high] = [Math.min(full.cents, value.cents), Math.max(full.cents, value.cents)];
  const times = a.yearly && value.cents > 0 ? a.yearly.minCents / value.cents : null;
  return {
    ...a,
    value: { kind: 'range', minCents: low, maxCents: high, period: value.period },
    yearly: times === null ? null : { minCents: low * times, maxCents: high * times },
    confidence: a.confidence === 'high' ? 'medium' : a.confidence,
  };
}

/** The tax estimate works out the Canada workers benefit exactly, except where Alberta, Quebec and Nunavut use their own amounts. */
function withTaxEstimate(s: Situation, a: Assessment): Assessment {
  if (a.program.id !== 'canada-workers-benefit' || !s.tax || a.verdict.truth === 'false' || ['ab', 'qc', 'nu'].includes(s.profile.province)) return a;
  const cents = sum(s.tax.adults.map((p) => p.lines.find((l) => l.line === '45300')?.cents ?? 0));
  if (cents === 0) return { ...a, outcome: a.outcome === 'not-available' ? a.outcome : 'not-eligible', value: { kind: 'exact', cents, period: 'year' }, yearly: { minCents: 0, maxCents: 0 } };
  return { ...a, value: { kind: 'exact', cents, period: 'year' }, yearly: { minCents: cents, maxCents: cents }, confidence: a.outcome === 'likely' ? 'high' : a.confidence };
}

function subjectsOf(program: Program, s: Situation): Subject[][] {
  const adults = s.profile.adults.map((_, adult) => ({ adult }));
  if (program.assessedOn === 'person') return adults.map((a) => [a]);
  if (program.assessedOn !== 'child') return [adults];
  const living = s.profile.children.flatMap((c, child) => (bornBy(s.date)(c) ? [child] : []));
  return living.map((child) => adults.map((a) => ({ ...a, child })));
}

/** Every program for every person it is assessed on. For couples and families, the adult with the best result claims. */
export function assessHousehold(programs: readonly Program[], situation: Situation): HouseholdAssessment[] {
  const run = (s: Situation, program: Program, subject: Subject): Assessment & { answers: Answers } => {
    const answers = answersFor(s, program, subject);
    return { ...withSharedCustody(s, withTaxEstimate(s, assess(program, answers, s.date)), subject), answers };
  };
  const supplement = programs.find((p) => p.id === 'guaranteed-income-supplement');
  // Fresh copies, so nothing kept here outlives this assessment.
  const first: Situation = { ...situation };
  const allowance = programs.find((p) => p.id === 'allowance');
  const likely = (from: Situation, program: Program | undefined): boolean[] => from.profile.adults.map((_, adult) => program !== undefined && run(from, program, { adult }).outcome === 'likely');
  // The Allowance depends on the partner's supplement, and then sets which table that supplement uses.
  const second: Situation = supplement ? { ...situation, gis: likely(first, supplement) } : first;
  const s: Situation = supplement && allowance ? { ...second, allowance: likely(second, allowance) } : second;
  reused.set(second, new Map());
  reused.set(s, new Map());
  return programs.flatMap((program) =>
    subjectsOf(program, s).map((choices): HouseholdAssessment => {
      const tried = choices.map((subject) => ({ subject, result: run(s, program, subject) }));
      const worth = (a: Assessment): number => RANK[a.outcome] * 1e12 + (a.yearly?.maxCents ?? 0);
      const best = tried.reduce((a, b) => (worth(b.result) > worth(a.result) ? b : a));
      const { subject, result } = best;
      const key = [program.id, program.assessedOn === 'person' ? `a${String(subject.adult)}` : '', subject.child === undefined ? '' : `c${s.profile.children[subject.child]?.id ?? String(subject.child)}`].filter(Boolean).join(':');
      const claim = s.profile.claims?.[key] ?? null;
      const adult = s.profile.adults[subject.adult];
      const filed = adult !== undefined && said('person.filedLatestReturn', adult) === true;
      const open = result.outcome === 'needs-info' ? result.verdict.missing : result.value.kind === 'unknown' ? result.value.missing : [];
      const ask = open.flatMap((input) => whatToAsk(input, s.profile, subject));
      const incomeEstimated = usesEstimatedIncome(s, program);
      const { receiving, inIncome } = told(s, program, adult);
      const automatic = filed && result.outcome === 'likely' && program.type === 'benefit' && program.delivery === 'automatic-after-filing';
      return {
        ...result,
        confidence: incomeEstimated && result.confidence === 'high' ? 'medium' : result.confidence,
        key, subject, claim, incomeEstimated, inIncome,
        incomeYear: program.incomeYearUsed === null ? null : incomeYear(program.incomeYearUsed, s.date),
        receiving: claim === 'receiving' || (claim === null && (receiving || automatic)),
        ask: [...new Map(ask.map((m) => [JSON.stringify(m), m])).values()],
      };
    }),
  );
}

/** What this household may be missing in a year. */
export function householdTotal(assessments: readonly HouseholdAssessment[]): Unclaimed {
  const wanted = assessments.filter((a) => a.claim !== 'not-for-me');
  const received = new Set(wanted.filter((a) => a.receiving || a.claim === 'claimed').map((a) => a.key));
  return unclaimedTotal(wanted, received);
}

/** Questions that would settle the most results, first. */
export function householdQuestions(assessments: readonly HouseholdAssessment[]): { ask: Missing; programs: string[] }[] {
  const found = new Map<string, { ask: Missing; programs: Set<string> }>();
  for (const a of assessments) {
    if (a.outcome === 'not-eligible' || a.outcome === 'not-available' || a.claim === 'not-for-me') continue;
    for (const ask of a.ask) {
      const id = JSON.stringify(ask);
      const entry = found.get(id) ?? { ask, programs: new Set<string>() };
      entry.programs.add(a.program.id);
      found.set(id, entry);
    }
  }
  return [...found].sort(([x, a], [y, b]) => b.programs.size - a.programs.size || (x < y ? -1 : 1)).map(([, { ask, programs }]) => ({ ask, programs: [...programs] }));
}

/** Results that change in the next 12 months: at each birthday and when a new benefit year or tax year starts. */
export function yearAhead(programs: readonly Program[], profile: Profile, today: string, tables: Tables): (Change & { key: string })[] {
  const last = `${String(yearOf(today) + 1)}${today.slice(4)}`;
  const years = [yearOf(today), yearOf(today) + 1];
  const people = [...profile.adults, ...profile.children];
  const birthdays = people.flatMap((p) => years.map((y) => `${String(y)}-${p.birthDate.slice(5) === '02-29' ? '03-01' : p.birthDate.slice(5)}`));
  const dates = [...new Set([...birthdays, ...years.flatMap((y) => [`${String(y)}-01-01`, `${String(y)}-07-01`])])].filter((d) => d > today && d <= last).sort();
  const on = (date: string): Map<string, HouseholdAssessment> => new Map(assessHousehold(programs, situationOn(profile, date, tables)).map((a) => [a.key, a]));
  const changes: (Change & { key: string })[] = [];
  let before = on(today);
  for (const date of dates) {
    const after = on(date);
    for (const [key, { program, outcome: to }] of after) {
      const from = before.get(key)?.outcome;
      // A record that has not been renewed yet says nothing about the household.
      if (from !== undefined && from !== to && to !== 'not-available' && from !== 'not-available') changes.push({ date, id: program.id, key, from, to });
    }
    before = after;
  }
  return changes;
}
