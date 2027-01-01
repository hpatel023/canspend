import type { Item } from '@charles/budget';
import { type Answers, TOPICS, type Tables, type TopicId } from '@charles/eligibility';
import type { Locale } from './i18n.ts';
import { paycheque } from './results.ts';
import { EMPTY, type Kid, type Person, type Saved, newPerson } from './saved.ts';

/** Kept for this browser tab only, apart from the visitor's own plan. */
export const SAMPLE_KEY = 'canspend-sample';
export const SAMPLES = ['student', 'family', 'retired'] as const;
export type SampleId = (typeof SAMPLES)[number];

const $ = (dollars: number): number => dollars * 100;

/**
 * Made-up people, with ages counted back from today so that they never go out of date.
 * With the tax tables, the pay in each budget is what the paycheques bring, so the budget agrees with the Pay page. Without them it is a round figure.
 */
export function sampleHousehold(id: SampleId, locale: Locale, today: string, tables?: Tables): Saved {
  const year = Number(today.slice(0, 4));
  const say = (en: string, fr: string): string => (locale === 'en' ? en : fr);
  const born = (age: number): string => `${String(year - age)}-01-01`;

  /** Someone who said no to every topic except those listed. */
  const person = (name: string, age: number, pay: number, net: number, on: TopicId[], answers: Answers, more: Partial<Person> = {}): Person => ({
    ...newPerson(), name, birthDate: born(age), incomeDone: true, sensitive: true,
    pays: pay > 0 ? [{ id: 'job', cents: Math.round($(pay) / 12), every: 'monthly', province: 'on' }] : [],
    net: { [String(year - 2)]: $(net), [String(year - 1)]: $(net) },
    topics: { ...Object.fromEntries(Object.keys(TOPICS).filter((t) => t !== 'core').map((t) => [t, false])), ...Object.fromEntries(on.map((t) => [t, true])) },
    answers: { 'person.residency': 'all-year', 'person.immigrationStatus': 'citizen', 'person.filedLatestReturn': true, 'person.livedInOwnedHomeLast4Years': false, 'person.workIncomeOnNotice': $(pay), 'person.oasOnNotice': 0, ...answers },
    ...more,
  });
  const child = (name: string, age: number): Kid => ({ id: name, name, birthDate: born(age), custody: 'full', answers: { 'child.hasDisabilityTaxCredit': false, 'child.receivesSpecialAllowance': false } });
  const row = (kind: Item['kind'], category: string, name: string, dollars: number): Item => ({ id: `${category}-${name}`, kind, category, name, cents: $(dollars), every: 'monthly', owner: 'shared' });
  const income = (name: string, dollars: number): Item => row('income', 'other', name, dollars);
  /** Pay as it reaches the bank each month, after what the employer takes off. */
  const paid = (name: string, people: readonly Person[], round: number): Item => {
    const each = tables ? people.flatMap((p) => p.pays.map((j) => paycheque(j, p.retirementPlanCents, tables, today)?.takeHome ?? null)) : [null];
    const cents = each.reduce<number | null>((n, x) => (n === null || x === null ? null : n + x), 0);
    return { ...income(name, round), cents: cents ?? $(round) };
  };
  const cost = (category: string, name: string, dollars: number): Item => row('expense', category, name, dollars);
  const bill = (name: string, category: string, dollars: number, rarelyUsed = false): Saved['subscriptions'][number] => ({ id: name, name, category, cents: $(dollars), every: 'monthly', rarelyUsed });
  const rent = say('Rent', 'Loyer'); const food = say('Groceries', 'Épicerie'); const phone = say('Phone and internet', 'Téléphone et Internet'); const pay = say('Take-home pay', 'Paie nette');
  const base: Saved = { ...EMPTY, ready: true };

  const student = [person('Maya', 20, 12000, 12000, ['studies'], {
      'person.studentStatus': 'full-time', 'person.isHighSchoolStudent': false, 'person.isUndergraduate': true, 'person.inDesignatedProgram': true, 'person.schoolEligibleForFederalAid': true, 'person.schoolEligibleForFullTimeGrant': true,
      'person.hasAssessedStudentNeed': true, 'person.restrictedFromStudentAid': false, 'person.studentAidCountsParents': true, 'person.parentsGrossIncome': $(60000), 'person.parentsFamilySize': 4, 'person.eligibleTuitionFees': $(7000),
      'person.coursesArePostSecondary': true, 'person.tuitionPaidByEmployerOrProgram': false, 'person.fullTimeStudentOver13Weeks': true, 'person.trainingCreditLimit': 0,
    })];
  if (id === 'student') return {
    ...base,
    people: student,
    items: [paid(pay, student, 940), income(say('Help from family', 'Aide de la famille'), 300), cost('housing', say('Room at home', 'Chambre à la maison'), 250), cost('groceries', food, 220), cost('transport', say('Transit pass', 'Laissez-passer de transport'), 130), cost('phone-internet', phone, 45), cost('school', say('Books', 'Livres'), 80), cost('fun', say('Going out', 'Sorties'), 120)],
    goals: [{ id: 'goal', name: say('Next year’s tuition', 'Droits de scolarité de l’an prochain'), targetCents: $(3500), savedCents: $(900), monthlyCents: $(200), owner: 'shared' }],
    subscriptions: [bill(say('Music', 'Musique'), 'subscriptions', 6), bill(say('Video', 'Vidéo'), 'subscriptions', 17, true)],
  };
  const family = [
    person('Sam', 36, 46000, 45000, ['children'], { 'person.childCareLetsParentsWorkStudyOrResearch': true }),
    person('Alex', 35, 26000, 25000, ['children'], { 'person.childCareLetsParentsWorkStudyOrResearch': true }),
  ];
  if (id === 'family') return {
    ...base, relationship: 'couple', partnerAgreed: true,
    people: family,
    kids: [child('Mia', 3), child('Leo', 8)],
    answers: { 'family.unreimbursedChildCareExpenses': $(8000), 'family.dependentChildrenWithInfirmity': 0 },
    items: [paid(pay, family, 5050), cost('housing', rent, 1950), cost('groceries', food, 950), cost('children', say('Child care', 'Garde d’enfants'), 670), cost('transport', say('Car and gas', 'Voiture et essence'), 520), cost('utilities', say('Electricity and heat', 'Électricité et chauffage'), 180), cost('phone-internet', phone, 165), cost('insurance', say('Insurance', 'Assurances'), 210), cost('fun', say('Family fun', 'Loisirs en famille'), 150)],
    goals: [{ id: 'goal', name: say('Emergency fund', 'Fonds d’urgence'), targetCents: $(6000), savedCents: $(1800), monthlyCents: $(150), owner: 'shared' }],
    subscriptions: [bill(say('Video', 'Vidéo'), 'subscriptions', 17), bill(say('Gym', 'Gym'), 'fitness', 55, true)],
    debts: [{ id: 'card', name: say('Credit card', 'Carte de crédit'), balanceCents: $(2400), yearlyRate: '0.1999', minimumCents: $(75) }],
  };
  const retired: Answers = { 'person.alwaysLivedInCanada': true };
  return {
    ...base, relationship: 'couple', partnerAgreed: true,
    people: [
      person('Rosa', 68, 0, 20800, ['retirement'], { ...retired, 'person.receivesOldAgeSecurity': true, 'person.receivesGuaranteedIncomeSupplement': false, 'person.hasEligiblePensionIncome': true, 'person.oasOnNotice': $(8800) }, { others: [{ id: 'oas', kind: 'oas', cents: $(8800) }, { id: 'pension', kind: 'pension', cents: $(12000) }] }),
      person('Jean', 62, 0, 0, ['retirement'], { ...retired, 'person.receivesAllowance': false }),
    ],
    items: [income(say('Pensions', 'Pensions'), 1730), cost('housing', say('Property tax and repairs', 'Taxes foncières et réparations'), 420), cost('groceries', food, 520), cost('utilities', say('Electricity and heat', 'Électricité et chauffage'), 190), cost('health', say('Pharmacy', 'Pharmacie'), 85), cost('phone-internet', phone, 95), cost('transport', say('Car and gas', 'Voiture et essence'), 240)],
    goals: [{ id: 'goal', name: say('New furnace', 'Nouvelle fournaise'), targetCents: $(5000), savedCents: $(2100), monthlyCents: $(100), owner: 'shared' }],
    subscriptions: [bill(say('Newspaper', 'Journal'), 'subscriptions', 24)],
  };
}
