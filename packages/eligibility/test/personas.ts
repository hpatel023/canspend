import type { AdultProfile, Answers, ChildProfile, Profile, TopicId } from '../src/index.ts';
import { TOPICS } from '../src/index.ts';

/**
 * Sample households. The expectations were written from the official rules before the code ran on them.
 * Amounts are worked out by hand; the comment shows the arithmetic.
 */
export interface Persona {
  who: string;
  profile: Profile;
  likely: string[];
  not: string[];
  needsInfo?: string[];
  /** Cents, or [lowest, highest]. */
  amounts?: Record<string, number | [number, number]>;
}

const $ = (dollars: number): number => Math.round(dollars * 100);
interface Extra {
  net?: number;
  total?: number;
  on?: TopicId[];
  answers?: Answers;
  income?: AdultProfile['income'];
}
/** An adult who said "no" to every topic except those listed. */
const adult = (birthDate: string, pay: number, { net, total, on = [], answers = {}, income = {} }: Extra = {}): AdultProfile => ({
  birthDate,
  income: { ...(pay > 0 ? { jobs: [{ province: 'on', pay: $(pay) }] } : {}), ...income },
  ...(net === undefined ? {} : { assessed: { '2025': { net: $(net), total: $(total ?? net) } } }),
  topics: { ...Object.fromEntries(Object.keys(TOPICS).filter((t) => t !== 'core').map((t) => [t, false])), ...Object.fromEntries(on.map((t) => [t, true])) },
  answers: { 'person.residency': 'all-year', 'person.immigrationStatus': 'citizen', 'person.filedLatestReturn': true, 'person.livedInOwnedHomeLast4Years': false,
    // These households had the same work income and OAS in the year of their notice.
    ...(net === undefined ? {} : { 'person.workIncomeOnNotice': $(pay) + (income.selfEmployment ?? 0), 'person.oasOnNotice': (income.income?.oas ?? 0) + (income.income?.gis ?? 0) }), ...answers },
});
const child = (birthDate: string, custody: ChildProfile['custody'] = 'full', answers: Answers = {}): ChildProfile => ({ birthDate, custody, answers: { 'child.hasDisabilityTaxCredit': false, ...answers } });
const home = (adults: Profile['adults'], more: Partial<Profile> = {}): Profile => ({ province: 'on', relationship: adults.length === 2 ? 'couple' : 'single', adults, children: [], ...more });
const RETIRED: Answers = { 'person.alwaysLivedInCanada': true };
const OFF_WORK: Answers = { 'person.insurableHoursSinceLastClaim': 1200, 'person.weeklyEarningsDownOver40Percent': true };

export const PERSONAS: Persona[] = [
  {
    who: 'student living with parents',
    profile: home([adult('2006-05-01', 12000, { net: 12000, on: ['studies'], answers: {
      'person.studentStatus': 'full-time', 'person.isHighSchoolStudent': false, 'person.isUndergraduate': true, 'person.inDesignatedProgram': true, 'person.schoolEligibleForFederalAid': true,
      'person.schoolEligibleForFullTimeGrant': true, 'person.hasAssessedStudentNeed': true, 'person.restrictedFromStudentAid': false, 'person.studentAidCountsParents': true, 'person.parentsGrossIncome': $(60000),
      'person.parentsFamilySize': 4, 'person.eligibleTuitionFees': $(7000), 'person.coursesArePostSecondary': true, 'person.tuitionPaidByEmployerOrProgram': false, 'person.fullTimeStudentOver13Weeks': true, 'person.trainingCreditLimit': 0,
    } })]),
    likely: ['canada-student-grant-full-time', 'canada-student-loans', 'tax-free-savings-account', 'canada-groceries-essentials-benefit'],
    not: ['canada-workers-benefit', 'canada-child-benefit', 'old-age-security-pension', 'canada-training-credit', 'canada-student-grant-part-time'],
    amounts: { 'canada-groceries-essentials-benefit': $(453.72) }, // 445 + 2% of (12,000 - 11,564)
  },
  {
    who: 'student whose parents earn too much for the grant',
    profile: home([adult('2006-05-01', 5000, { net: 5000, on: ['studies'], answers: {
      'person.studentStatus': 'full-time', 'person.isUndergraduate': true, 'person.inDesignatedProgram': true, 'person.schoolEligibleForFederalAid': true, 'person.schoolEligibleForFullTimeGrant': true,
      'person.hasAssessedStudentNeed': true, 'person.restrictedFromStudentAid': false, 'person.studentAidCountsParents': true, 'person.parentsGrossIncome': $(150000), 'person.parentsFamilySize': 4,
    } })]),
    likely: ['canada-student-loans'],
    not: ['canada-student-grant-full-time'],
  },
  {
    who: 'low-wage worker',
    profile: home([adult('1998-02-02', 22000, { net: 21500 })]),
    likely: ['canada-workers-benefit', 'canada-groceries-essentials-benefit', 'canada-employment-credit', 'basic-personal-amount', 'first-home-savings-account'],
    not: ['guaranteed-income-supplement', 'canada-child-benefit', 'cpp-retirement-pension', 'canadian-dental-care-plan'],
    amounts: { 'canada-groceries-essentials-benefit': $(643.72) }, // 445 + 2% of (21,500 - 11,564)
  },
  {
    who: 'single high earner',
    profile: home([adult('1986-02-02', 150000, { net: 145000, on: ['health'], answers: { 'person.hasAccessToPrivateDentalInsurance': false } })]),
    likely: ['tax-free-savings-account', 'canada-employment-credit'],
    not: ['canada-groceries-essentials-benefit', 'canada-workers-benefit', 'canadian-dental-care-plan'],
  },
  {
    who: 'two-earner couple without children',
    profile: home([adult('1991-02-02', 60000, { net: 58000 }), adult('1990-02-02', 60000, { net: 58000 })]),
    likely: ['canada-employment-credit'],
    not: ['canada-groceries-essentials-benefit', 'canada-workers-benefit', 'spouse-or-partner-credit', 'eligible-dependant-credit'],
  },
  {
    who: 'one-earner couple with no dental plan',
    profile: home([
      adult('1991-02-02', 48000, { net: 47000, on: ['health'], answers: { 'person.hasAccessToPrivateDentalInsurance': false } }),
      adult('1990-02-02', 0, { net: 0, on: ['health'], answers: { 'person.hasAccessToPrivateDentalInsurance': false } }),
    ]),
    likely: ['spouse-or-partner-credit', 'canadian-dental-care-plan', 'canada-groceries-essentials-benefit'],
    not: ['canada-child-benefit'],
    amounts: { 'canada-groceries-essentials-benefit': $(861.6) }, // 890 - 5% of (47,000 - 46,432)
  },
  {
    who: 'two parents with two children and child care',
    profile: home([
      adult('1990-03-03', 46000, { net: 45000, on: ['children'], answers: { 'person.childCareLetsParentsWorkStudyOrResearch': true } }),
      adult('1991-04-04', 26000, { net: 25000, on: ['children'], answers: { 'person.childCareLetsParentsWorkStudyOrResearch': true } }),
    ], { children: [child('2023-06-15', 'full', { 'child.receivesSpecialAllowance': false }), child('2018-01-20', 'full', { 'child.receivesSpecialAllowance': false })], answers: { 'family.unreimbursedChildCareExpenses': $(8000), 'family.dependentChildrenWithInfirmity': 0 } }),
    likely: ['canada-child-benefit', 'canada-groceries-essentials-benefit', 'child-care-expense-deduction'],
    not: ['canada-learning-bond', 'child-disability-benefit', 'eligible-dependant-credit'],
    amounts: {
      'canada-child-benefit': $(10752), // 8,157 + 6,883 - 13.5% of (70,000 - 38,237)
      'canada-groceries-essentials-benefit': $(179.6), // 890 + 2 x 234 - 5% of (70,000 - 46,432)
    },
  },
  {
    who: 'single parent on a low income',
    profile: home([adult('1994-03-03', 31000, { net: 30000, on: ['children'] })], {
      relationship: 'separated', children: [child('2021-03-10', 'full', { 'child.receivesChildBenefitOrSpecialAllowanceEver': true, 'child.receivesSpecialAllowance': false, 'child.respContributionsThisYear': 0 })],
    }),
    likely: ['canada-child-benefit', 'canada-groceries-essentials-benefit', 'canada-learning-bond', 'eligible-dependant-credit', 'canada-workers-benefit'],
    not: ['spouse-or-partner-credit', 'child-disability-benefit'],
    amounts: { 'canada-child-benefit': $(8157), 'canada-groceries-essentials-benefit': $(1124) }, // 445 + 234 + 445
  },
  {
    who: 'parent of a child with a disability',
    profile: home([adult('1988-03-03', 95000, { net: 92847 })], { relationship: 'divorced', children: [child('2016-03-10', 'full', { 'child.hasDisabilityTaxCredit': true })] }),
    likely: ['canada-child-benefit', 'child-disability-benefit'],
    not: ['canada-groceries-essentials-benefit'],
    amounts: {
      'child-disability-benefit': $(3160), // 3,480 - 3.2% of 10,000
      'canada-child-benefit': $(3440), // 6,883 - (3,123 + 3.2% of 10,000)
    },
  },
  {
    who: 'parent sharing custody equally',
    profile: home([adult('1988-03-03', 41000, { net: 40000 })], { relationship: 'divorced', children: [child('2016-03-10', 'shared')] }),
    likely: ['canada-child-benefit', 'canada-groceries-essentials-benefit'],
    not: ['spouse-or-partner-credit'],
    amounts: {
      'canada-child-benefit': $(3379.8), // half of 6,883 - 7% of (40,000 - 38,237)
      'canada-groceries-essentials-benefit': [$(679), $(1124)], // without the child, and with
    },
  },
  {
    who: 'blended family with one shared child',
    profile: home([adult('1988-03-03', 50000, { net: 50000 }), adult('1987-03-03', 41000, { net: 40000 })], { children: [child('2022-06-10', 'full', { 'child.receivesSpecialAllowance': false }), child('2014-06-10', 'shared', { 'child.receivesSpecialAllowance': false })] }),
    likely: ['canada-child-benefit'],
    not: ['canada-learning-bond'],
    // One child: 8,157 - 3,123 - 3.2% of 7,153. Two: 15,040 - 6,022 - 5.7% of 7,153.
    amounts: { 'canada-child-benefit': [$(4805.1), $(8610.28)] },
  },
  {
    who: 'separated parent who pays support',
    profile: home([adult('1984-03-03', 58000, { net: 55000, on: ['support'], answers: { 'person.deductibleSpousalSupportPaid': $(12000), 'person.supportUnderCourtOrderOrWrittenAgreement': true, 'person.paysChildSupportForEligibleDependant': true } })], {
      relationship: 'separated', children: [child('2016-03-10', 'less')],
    }),
    likely: ['support-payments-deduction', 'canada-groceries-essentials-benefit'],
    not: ['canada-child-benefit', 'eligible-dependant-credit'],
    amounts: { 'canada-groceries-essentials-benefit': $(250.6) }, // 445 + 234 - 5% of (55,000 - 46,432)
  },
  {
    who: 'single senior on a small pension',
    profile: home([adult('1954-03-03', 0, { net: 19000, on: ['retirement'], income: { income: { oas: $(8800), pension: $(10200) } }, answers: {
      ...RETIRED, 'person.receivesOldAgeSecurity': true, 'person.receivesGuaranteedIncomeSupplement': false, 'person.eligiblePensionIncome': $(10200), 'person.hasEligiblePensionIncome': true, 'person.oasMonthsDeferredAfter65': 0,
    } })]),
    likely: ['guaranteed-income-supplement', 'old-age-security-pension', 'age-amount-credit'],
    not: ['allowance', 'allowance-for-the-survivor', 'canada-disability-benefit', 'pension-income-splitting'],
    amounts: { 'old-age-security-pension': $(765.55) },
  },
  {
    who: 'senior who still works part-time',
    // Income for GIS: 40,000 - 9,000 of OAS - 5,000 - half of 10,000 = 21,000, under the limit of 23,208.
    profile: home([adult('1958-03-03', 15000, { net: 40000, on: ['retirement'], income: { income: { oas: $(9000), pension: $(16000) } }, answers: { ...RETIRED, 'person.receivesOldAgeSecurity': true } })]),
    likely: ['guaranteed-income-supplement'],
    not: ['allowance'],
  },
  {
    who: 'senior with a comfortable pension',
    profile: home([adult('1954-03-03', 0, { net: 62000, on: ['retirement'], income: { income: { oas: $(8800), pension: $(53200) } }, answers: { ...RETIRED, 'person.receivesOldAgeSecurity': true } })]),
    likely: ['age-amount-credit'],
    not: ['guaranteed-income-supplement', 'canada-groceries-essentials-benefit'],
  },
  {
    who: 'senior couple, one partner aged 62 with no income',
    profile: home([
      adult('1958-03-03', 0, { net: 20800, on: ['retirement'], income: { income: { oas: $(8800), pension: $(12000) } }, answers: { ...RETIRED, 'person.receivesOldAgeSecurity': true, 'person.receivesGuaranteedIncomeSupplement': false, 'person.hasEligiblePensionIncome': true } }),
      adult('1964-03-03', 0, { net: 0, on: ['retirement'], answers: { ...RETIRED, 'person.receivesAllowance': false } }),
    ]),
    likely: ['guaranteed-income-supplement', 'allowance', 'pension-income-splitting'],
    // The older partner owes no tax, so the credit for a partner is worth nothing.
    not: ['allowance-for-the-survivor', 'canada-workers-benefit', 'spouse-or-partner-credit'],
  },
  {
    who: 'widow aged 62',
    profile: home([adult('1964-03-03', 8000, { net: 8000, on: ['retirement', 'loss'], answers: { ...RETIRED, 'person.relationshipToDeceasedAtDeath': 'married', 'person.deceasedPartnerMetCppContributionRule': true } })], { relationship: 'widowed' }),
    likely: ['allowance-for-the-survivor', 'cpp-survivors-pension'],
    not: ['allowance', 'guaranteed-income-supplement', 'spouse-or-partner-credit'],
  },
  {
    who: 'person arranging a parent’s estate',
    profile: home([adult('1980-03-03', 50000, { net: 48000, on: ['loss'], answers: {
      'person.partnerDied': false, 'person.isExecutorFuneralPayerOrNextOfKin': true, 'person.deceasedMetCppContributionRule': true, 'person.deceasedLastLivedInQuebec': false,
      'person.deceasedDiedIn2025OrLater': true, 'person.deceasedReceivedCppOrQppPension': false, 'person.deceasedHasEligibleSurvivor': false,
    } })]),
    likely: ['cpp-death-benefit'],
    not: ['cpp-survivors-pension', 'allowance-for-the-survivor'],
  },
  {
    who: 'laid-off worker',
    profile: home([adult('1981-03-03', 30000, { net: 50000, on: ['jobloss'], answers: {
      ...OFF_WORK, 'person.usualWeeklyPay': $(1000), 'person.lostInsurableJobThroughNoFault': true, 'person.withoutWorkAndPay7Days': true, 'person.availableAndLookingForWork': true, 'person.insurableHoursMeetRegionalMinimum': true,
      'person.inLabourDispute': false, 'person.employmentEnded': true, 'person.formerEmployerInsolvent': true, 'person.unpaidWagesFromInsolventEmployer': $(2500), 'person.employerInsolvencyYear': 2026, 'person.controlledOrManagedInsolventEmployer': false,
    } })]),
    likely: ['ei-regular-benefits', 'wage-earner-protection-program'],
    not: ['ei-sickness-benefits', 'ei-maternity-benefits'],
    amounts: { 'ei-regular-benefits': $(550) }, // 55% of 1,000
  },
  {
    who: 'worker on sick leave',
    profile: home([adult('1981-03-03', 52000, { net: 50000, on: ['leave'], answers: { ...OFF_WORK, 'person.unableToWorkForMedicalReasons': true } })]),
    likely: ['ei-sickness-benefits'],
    not: ['ei-regular-benefits'],
    amounts: { 'ei-sickness-benefits': $(550) }, // 55% of 52,000 / 52
  },
  {
    who: 'expecting couple in Ontario',
    profile: home([adult('1995-03-03', 62400, { net: 60000, on: ['baby'], answers: { ...OFF_WORK, 'person.pregnantOrRecentlyGaveBirth': true, 'person.caringForNewbornOrNewlyAdoptedChild': true, 'person.childArrivingByAdoptionOrSurrogacy': false, 'person.choosesExtendedParentalBenefits': false } }), adult('1994-03-03', 50000, { net: 48000 })]),
    likely: ['ei-maternity-benefits', 'ei-parental-benefits'],
    not: ['canada-child-benefit', 'ei-adoption-benefits'],
    amounts: { 'ei-maternity-benefits': $(660), 'ei-parental-benefits': $(660) }, // 55% of 1,200
  },
  {
    who: 'expecting couple in Quebec',
    profile: home([adult('1995-03-03', 62400, { net: 60000, on: ['baby'], answers: { ...OFF_WORK, 'person.pregnantOrRecentlyGaveBirth': true, 'person.caringForNewbornOrNewlyAdoptedChild': true } }), adult('1994-03-03', 50000, { net: 48000 })], { province: 'qc' }),
    likely: ['canada-employment-credit'],
    not: ['ei-maternity-benefits', 'ei-parental-benefits', 'canada-workers-benefit'],
  },
  {
    who: 'Quebec family of four',
    profile: home([adult('1990-03-03', 40000, { net: 38237 }), adult('1991-04-04', 0, { net: 0 })], { province: 'qc', children: [child('2019-06-15'), child('2017-01-20')] }),
    likely: ['canada-child-benefit', 'spouse-or-partner-credit', 'canada-workers-benefit', 'quebec-family-allowance', 'quebec-school-supplies-supplement'],
    not: ['canada-student-loans', 'quebec-loans-and-bursaries', 'quebec-social-assistance', 'ontario-child-benefit'],
    // 2 x 6,883, at the income where the reduction starts. Family Allowance is shown for each child.
    amounts: { 'canada-child-benefit': $(13766), 'quebec-family-allowance': [$(1259), $(3165)] },
  },
  {
    who: 'CEGEP student in Quebec living with parents',
    profile: home([adult('2008-09-01', 6000, { net: 6000, on: ['studies'], answers: { 'person.studentStatus': 'full-time', 'person.isHighSchoolStudent': false, 'person.alreadyReceivedPerspectiveScholarship': false, 'person.inFinalMandatoryInternshipInQuebec': false } })], { province: 'qc' }),
    likely: [],
    needsInfo: ['quebec-loans-and-bursaries'],
    not: ['canada-student-loans', 'canada-student-grant-full-time', 'ontario-student-assistance-program', 'quebec-part-time-education-loan', 'quebec-perspective-scholarship', 'quebec-intern-success-scholarship'],
  },
  {
    who: 'widowed retiree in Quebec who worked there',
    profile: home([adult('1959-05-01', 0, { net: 18000, on: ['retirement', 'loss'], answers: { ...RETIRED, 'person.hasWorkedInQuebec': true, 'person.hasValidCppContribution': false, 'person.worksWhileReceivingQppPension': false, 'person.partnerDied': true, 'person.deceasedPaidIntoQpp': true } })], { province: 'qc' }),
    likely: ['qpp-retirement-pension', 'old-age-security-pension'],
    needsInfo: ['qpp-surviving-spouses-pension'],
    not: ['cpp-retirement-pension', 'qpp-disability-pension', 'qpp-retirement-pension-supplement', 'ontario-guaranteed-annual-income-system'],
  },
  {
    who: 'self-employed parent with an EI agreement',
    profile: home([adult('1990-03-03', 0, { net: 38000, on: ['baby'], income: { selfEmployment: $(40000) }, answers: {
      'person.insurableHoursSinceLastClaim': 0, 'person.weeklyEarningsDownOver40Percent': false, 'person.selfEmployedEiAgreementOver12Months': true, 'person.selfEmployedWorkTimeDownOver40Percent': true, 'person.pregnantOrRecentlyGaveBirth': false, 'person.caringForNewbornOrNewlyAdoptedChild': true,
    } })], { children: [child('2026-11-01')] }),
    likely: ['ei-parental-benefits', 'canada-child-benefit'],
    not: ['canada-employment-credit', 'ei-maternity-benefits'],
    amounts: { 'canada-child-benefit': $(8157) },
  },
  {
    who: 'gig worker',
    profile: home([adult('1996-03-03', 0, { net: 24000, income: { selfEmployment: $(25000) } })]),
    likely: ['canada-workers-benefit', 'canada-groceries-essentials-benefit'],
    not: ['canada-employment-credit'],
    amounts: { 'canada-groceries-essentials-benefit': $(679) }, // 445 + the most that can be added, 234
  },
  {
    who: 'family that arrived this year',
    profile: home([adult('1990-03-03', 30000, { answers: { 'person.residency': 'part-year', 'person.immigrationStatus': 'permanent-resident', 'person.filedLatestReturn': false } }), adult('1991-04-04', 0, { answers: { 'person.residency': 'part-year', 'person.immigrationStatus': 'permanent-resident', 'person.filedLatestReturn': false } })], { children: [child('2024-06-15')] }),
    likely: ['canada-child-benefit', 'canada-groceries-essentials-benefit'],
    not: ['canada-workers-benefit', 'canadian-dental-care-plan'],
    amounts: { 'canada-child-benefit': $(8157) },
  },
  {
    who: 'refugee living alone',
    profile: home([adult('1990-03-03', 18000, { net: 9000, answers: { 'person.immigrationStatus': 'protected-person' } })]),
    likely: ['canada-groceries-essentials-benefit', 'canada-workers-benefit'],
    not: ['first-time-home-buyers-gst-hst-rebate'],
    amounts: { 'canada-groceries-essentials-benefit': $(445) },
  },
  {
    who: 'temporary resident with a short permit and a child',
    profile: home([adult('1990-03-03', 30000, { net: 25000, answers: { 'person.immigrationStatus': 'temporary-resident-under-18-months' } })], { children: [child('2020-06-15')] }),
    likely: ['canada-groceries-essentials-benefit'],
    not: ['canada-child-benefit'],
  },
  {
    who: 'person registered under the Indian Act, with a child',
    profile: home([adult('1990-03-03', 30000, { net: 28000, answers: { 'person.immigrationStatus': 'registered-indian' } })], { children: [child('2020-12-31')] }),
    likely: ['canada-child-benefit'],
    not: ['guaranteed-income-supplement'],
    amounts: { 'canada-child-benefit': $(8157) }, // The child turns 6 tomorrow
  },
  {
    who: 'adult with the Disability Tax Credit and a low income',
    profile: home([adult('1991-03-03', 0, { net: 16000, on: ['disability'], income: { income: { socialAssistance: $(16000) } }, answers: {
      'person.hasDisabilityTaxCredit': true, 'person.impairmentLasts12MonthsOrMore': true, 'person.hasMarkedRestriction': true, 'person.hasRdsp': false,
    } })]),
    likely: ['canada-disability-benefit', 'registered-disability-savings-plan', 'disability-tax-credit'],
    not: ['canada-disability-savings-bond', 'canada-workers-benefit'],
  },
  {
    who: 'adult with the Disability Tax Credit and a high income',
    profile: home([adult('1991-03-03', 120000, { net: 115000, on: ['disability'], answers: { 'person.hasDisabilityTaxCredit': true } })]),
    likely: ['registered-disability-savings-plan'],
    not: ['canada-workers-benefit'],
    needsInfo: ['canada-disability-benefit'],
  },
  {
    who: 'worker who can no longer work because of a disability',
    profile: home([adult('1975-03-03', 0, { net: 30000, on: ['disability'], answers: {
      'person.disabilityPreventsAnyRegularWork': true, 'person.disabilityLongTermOrLikelyFatal': true, 'person.cppContributionYearsInLast6': 5, 'person.cppContributionYearsTotal': 28, 'person.hasDisabilityTaxCredit': false,
    } })]),
    likely: ['cpp-disability-benefit'],
    not: ['cpp-post-retirement-disability-benefit', 'canada-disability-benefit'],
  },
  {
    who: 'adult caring for a parent at home',
    profile: home([adult('1975-03-03', 50000, { net: 48000, on: ['caregiver'], answers: {
      'person.supportsPersonWithInfirmity': true, 'person.relationshipToPersonSupported': 'parent', 'person.ageOfPersonSupported': 80, 'person.netIncomeOfPersonSupported': $(15000),
      'person.personSupportedLivedInCanadaThisYear': true, 'person.personSupportedLivesWithYou': true, 'person.paysChildSupportForPersonSupported': false,
    } })]),
    likely: ['canada-caregiver-credit', 'eligible-dependant-credit'],
    not: ['ei-compassionate-care-benefits'],
  },
  {
    who: 'worker caring for a dying relative',
    profile: home([adult('1975-03-03', 52000, { net: 48000, on: ['leave'], answers: { ...OFF_WORK, 'person.unableToWorkForMedicalReasons': false, 'person.caringForPersonAtEndOfLife': true, 'person.caringForCriticallyIllPerson': true, 'person.isFamilyOrLikeFamilyOfPersonCaredFor': true, 'person.ageOfPersonCaredFor': 70 } })]),
    likely: ['ei-compassionate-care-benefits', 'ei-family-caregiver-benefit-adults'],
    not: ['ei-family-caregiver-benefit-children', 'ei-sickness-benefits'],
  },
  {
    who: 'Veteran with a service injury',
    profile: home([adult('1981-03-03', 40000, { net: 40000, on: ['military'], answers: {
      'person.veteranStatus': 'caf-veteran', 'person.hasServiceRelatedCondition': true, 'person.hasDiagnosedCondition': true, 'person.appliedForDisabilityBeforeApril2006': false, 'person.serviceHealthProblemLimitsHomeWorkOrCommunity': true,
      'person.inVeteransRehabilitationProgram': false, 'person.receivesVeteransDisabilityBenefit': false,
    } })]),
    likely: ['veterans-pain-and-suffering-compensation', 'veterans-rehabilitation-services'],
    not: ['veterans-disability-pension', 'veterans-clothing-allowance'],
  },
  {
    who: 'partner of a member who died in service',
    profile: home([adult('1985-03-03', 40000, { net: 40000, on: ['military', 'loss'], answers: { 'person.relationshipToDeceasedMilitary': 'partner', 'person.militaryMemberDiedFromServiceWithin30Days': true, 'person.deceasedMilitaryDiedBefore65FromService': true, 'person.veteranStatus': 'none' } })], { relationship: 'widowed' }),
    likely: ['military-death-benefit', 'income-replacement-benefit-survivors'],
    not: ['veterans-pain-and-suffering-compensation', 'income-replacement-benefit'],
  },
  {
    who: 'electrician apprentice in school',
    profile: home([adult('2002-03-03', 38000, { net: 36000, on: ['trades'], answers: {
      'person.isEmployedTradesperson': true, 'person.isApprenticeInRedSealTrade': true, 'person.inTechnicalTraining': true, 'person.apprenticeLoanPeriodsFunded': 1, 'person.eligibleTradesToolsCost': $(2000), 'person.isRegisteredApprenticeMechanic': false,
    } })]),
    likely: ['tradespersons-tools-deduction'],
    not: ['apprentice-mechanic-tools-deduction'],
    needsInfo: ['canada-apprentice-loan'],
  },
  {
    who: 'teacher who is also a volunteer firefighter',
    profile: home([adult('1985-03-03', 80000, { net: 72000, on: ['jobs', 'work'], answers: {
      'person.isTeacherOrEarlyChildhoodEducator': true, 'person.hasValidTeachingCertificate': true, 'person.unreimbursedTeachingSupplies': $(600), 'person.isVolunteerFirefighter': true, 'person.eligibleVolunteerEmergencyHours': 200,
      'person.claimsEmergencyVolunteerIncomeExemption': false, 'person.unionOrProfessionalDuesPaid': $(1200), 'person.isSearchAndRescueVolunteer': false, 'person.isTransportEmployee': false,
    } })]),
    likely: ['educator-school-supply-credit', 'volunteer-firefighters-credit', 'union-and-professional-dues-deduction'],
    not: ['search-and-rescue-volunteers-credit', 'transport-employees-meals-deduction'],
  },
  {
    who: 'long-haul truck driver',
    profile: home([adult('1980-03-03', 65000, { net: 63000, on: ['jobs'], answers: { 'person.isClergyOrReligiousOrderMember': false, 'person.isTeacherOrEarlyChildhoodEducator': false, 'person.isTransportEmployee': true, 'person.paysOwnMealsAndLodgingOnTrips': true } })]),
    likely: ['transport-employees-meals-deduction'],
    not: ['clergy-residence-deduction', 'educator-school-supply-credit'],
  },
  {
    who: 'couple buying a first, newly built home',
    profile: home([
      adult('1997-03-03', 70000, { net: 66000, on: ['home', 'saving'], answers: {
        'person.hasAgreementToBuyOrBuildHome': true, 'person.boughtQualifyingHomeInCanadaThisYear': true, 'person.willLiveInHomeWithinOneYear': true, 'person.usedFirstTimeBuyerGstRebateBefore': false, 'person.owesHomeBuyersPlanBalance': false, 'person.hasRrspSavings': true,
      } }),
      adult('1996-03-03', 40000, { net: 38000 }),
    ], { answers: {
      'household.livedInOwnedHomeThisYearOrPast4Years': false, 'household.boughtOrBuiltNewHome': true, 'household.newHomeIsPrimaryResidence': true, 'household.newHomeAgreementWithinRebateDates': true, 'household.newHomePrice': $(500000), 'household.gstPaidOnNewHome': $(25000),
    } }),
    likely: ['first-time-home-buyers-gst-hst-rebate', 'home-buyers-amount', 'home-buyers-plan', 'first-home-savings-account'],
    not: ['gst-hst-new-housing-rebate'],
    amounts: { 'first-time-home-buyers-gst-hst-rebate': $(25000) },
  },
  {
    who: 'Yukon resident',
    profile: home([adult('1980-03-03', 65000, { net: 63000, on: ['north'], answers: { 'person.livesInPrescribedNorthernOrIntermediateZone': true, 'person.monthsInPrescribedZone': 24 } })], { province: 'yt' }),
    likely: ['northern-residents-deductions'],
    not: ['canada-workers-benefit'],
  },
  {
    who: 'self-employed fisher in Newfoundland',
    profile: home([adult('1980-03-03', 0, { net: 20000, on: ['fishing'], income: { selfEmployment: $(20000) }, answers: {
      'person.isSelfEmployedFisher': true, 'person.availableAndLookingForWork': true, 'person.fishingEarningsInQualifyingPeriod': $(9000), 'person.fishingWeeklyInsurableEarnings': $(900),
    } })], { province: 'nl' }),
    likely: ['ei-fishing-benefits', 'canada-workers-benefit'],
    not: ['ei-regular-benefits'],
    amounts: { 'ei-fishing-benefits': $(495) }, // 55% of 900
  },
  {
    who: 'person on social assistance who does not file',
    profile: home([adult('1980-03-03', 0, { income: { income: { socialAssistance: $(9000) } }, answers: { 'person.filedLatestReturn': false } })]),
    likely: ['canada-groceries-essentials-benefit'],
    not: ['canada-workers-benefit'],
    amounts: { 'canada-groceries-essentials-benefit': $(445) },
  },
  {
    who: 'graduate repaying student loans',
    profile: home([adult('2000-03-03', 42000, { net: 40000, on: ['loans'], answers: {
      'person.hasGovernmentStudentLoan': true, 'person.hasFederalStudentLoan': true, 'person.studentLoanInRepayment': true, 'person.studentLoanPaymentsUpToDate': true, 'person.studentLoanInterestPaidUnclaimed': $(400),
      'person.studentLoanWasRefinancedWithOtherDebt': false, 'person.loanForgivenessOccupationGroup': 'none', 'person.unableToRepayStudentLoan': false,
    } })]),
    likely: ['repayment-assistance-plan', 'student-loan-interest-credit'],
    not: ['canada-student-loan-forgiveness', 'severe-permanent-disability-benefit', 'repayment-assistance-plan-disabilities'],
    amounts: { 'student-loan-interest-credit': $(56) }, // 14% of 400
  },
  {
    who: 'person released from prison this year',
    profile: home([adult('1980-03-03', 15000, { net: 0, on: ['custody'], answers: { 'person.inJail': false, 'person.inPrison90DaysOrMore': true, 'person.servingFederalSentence2YearsOrMore': false } })]),
    likely: ['tax-free-savings-account'],
    not: ['canada-groceries-essentials-benefit', 'canada-workers-benefit'],
  },
  {
    who: 'adoptive parents',
    profile: home([adult('1985-03-03', 90000, { net: 80000, on: ['baby'], answers: { ...OFF_WORK, 'person.pregnantOrRecentlyGaveBirth': false, 'person.childArrivingByAdoptionOrSurrogacy': true, 'person.adoptionFinalizedThisYear': true, 'person.adoptedChildUnder18': true, 'person.eligibleAdoptionExpenses': $(10000) } }), adult('1985-04-03', 60000, { net: 55000 })], { children: [child('2025-09-01')] }),
    likely: ['adoption-expense-credit', 'ei-adoption-benefits'],
    not: ['ei-maternity-benefits', 'canada-groceries-essentials-benefit'],
    amounts: { 'adoption-expense-credit': $(1400) }, // 14% of 10,000
  },
  {
    who: 'homeowner renovating for an older parent',
    profile: home([adult('1980-03-03', 90000, { net: 80000, on: ['renovation'], answers: { 'person.homeAccessibilityExpenses': $(5000), 'person.secondaryUnitRenovationExpenses': 0, 'person.livedInOwnedHomeLast4Years': true } })], {
      answers: { 'household.renovationForPersonAged65OrWithDisabilityCredit': true, 'household.homeOwnedAndLivedInByEligiblePerson': true },
    }),
    likely: ['home-accessibility-tax-credit'],
    not: ['multigenerational-home-renovation-tax-credit', 'first-home-savings-account'],
    amounts: { 'home-accessibility-tax-credit': $(700) }, // 14% of 5,000
  },
  {
    who: 'landlord who gives to charity and moved for work',
    profile: home([adult('1980-03-03', 60000, { net: 70000, on: ['saving', 'moving'], income: { income: { rental: $(12000), interest: $(500) } }, answers: {
      'person.eligibleDonations': $(500), 'person.federalPoliticalContributions': 0, 'person.investmentCarryingChargesPaid': $(300), 'person.newHomeAtLeast40KmCloserToWorkOrSchool': true, 'person.movedForWorkOrBusiness': true, 'person.rrspDeductionLimit': $(10000),
    } })]),
    likely: ['charitable-donation-credit', 'investment-carrying-charges-deduction', 'moving-expense-deduction', 'rrsp-deduction'],
    not: ['political-contribution-credit'],
  },
  // Families from the student and age guides (Phase 10), with Ontario programs.
  {
    who: 'parents of a newborn in Ontario on one low income',
    profile: home([adult('1995-03-03', 28000, { net: 28000, on: ['children'] }), adult('1996-04-03', 0, { net: 0 })], { children: [child('2026-10-10')] }),
    likely: ['canada-child-benefit', 'ontario-child-benefit', 'healthy-smiles-ontario'],
    not: ['ontario-seniors-dental-care-program', 'ontario-student-assistance-program', 'summer-company'],
    amounts: { 'ontario-child-benefit': $(1669.2) }, // 1,760 - 8% of (28,000 - 26,865)
  },
  {
    who: 'grade 12 student who wants to run a summer business',
    profile: home([adult('2008-06-15', 3000, { net: 3000, on: ['studies', 'business'], answers: { 'person.studentStatus': 'none', 'person.isHighSchoolStudent': true, 'person.startingOrGrowingSmallBusiness': true } })]),
    likely: [],
    not: ['ontario-student-assistance-program', 'starter-company-plus', 'ontario-seniors-dental-care-program'],
    needsInfo: ['summer-company'],
  },
  {
    who: 'Ontario apprentice who finished level 1',
    profile: home([adult('2003-02-02', 35000, { net: 34000, on: ['trades'], answers: { 'person.isRegisteredOntarioApprentice': true, 'person.ontarioApprentice12MonthsWithLevel1': true, 'person.inTechnicalTraining': true, 'person.certifiedInNonRedSealTradeWithin180Days': false } })]),
    likely: ['ontario-apprentice-tools-grant', 'apprentice-development-benefit'],
    not: ['apprenticeship-completion-bonus', 'starter-company-plus'],
    amounts: { 'ontario-apprentice-tools-grant': [$(400), $(1000)] },
  },
  {
    who: 'Ontario college student with a disability',
    profile: home([adult('2005-02-02', 6000, { net: 6000, on: ['studies', 'disability'], answers: {
      'person.studentStatus': 'full-time', 'person.isHighSchoolStudent': false, 'person.inDesignatedProgram': true, 'person.restrictedFromStudentAid': false, 'person.needsEducationServicesOrEquipment': true, 'person.hasDisabilityRecognizedForStudentAid': true,
    } })]),
    likely: ['ontario-student-assistance-program'],
    not: ['apprentice-development-benefit', 'starter-company-plus'],
    needsInfo: ['bursary-for-students-with-disabilities'],
  },
  {
    who: 'graduate at a non-profit who starts to repay student loans',
    profile: home([adult('2002-02-02', 30000, { net: 20000, on: ['loans'], answers: { 'person.hasGovernmentStudentLoan': true, 'person.leftFullTimeStudiesWithin6Months': true, 'person.works30HoursForOwnNewBusinessOrNonProfit': true, 'person.unableToRepayStudentLoan': false, 'person.isOntarioMedicalResident': false } })]),
    likely: [],
    not: ['ontario-severe-permanent-disability-benefit', 'resident-loan-interest-relief-program', 'ontario-student-assistance-program'],
    needsInfo: ['osap-grace-period-extension'],
  },
  {
    who: 'Ontario widow of 78 with a low income and no dental plan',
    profile: home([adult('1948-02-02', 0, { net: 21000, on: ['retirement', 'health', 'disability'], income: { income: { oas: $(9000), gis: $(5000), cppBenefits: $(7000) } }, answers: { ...RETIRED, 'person.hasOntarioHealthCard': true, 'person.hasAccessToPrivateDentalInsurance': false, 'person.receivesOntarioWorksOrOdsp': false, 'person.hasLimitedMobilityOrVeryLowVision': true } })], { relationship: 'widowed' }),
    likely: ['ontario-seniors-dental-care-program', 'ontario-accessible-parking-permit', 'ontario-drug-benefit'],
    not: ['ontario-child-benefit', 'summer-company', 'ontario-student-assistance-program'],
  },
];
