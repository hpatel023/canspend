/** What a household enters for one tax year. Money is whole cents. */
export type Province = 'ab' | 'bc' | 'mb' | 'nb' | 'nl' | 'ns' | 'nt' | 'nu' | 'on' | 'pe' | 'qc' | 'sk' | 'yt';

export interface Job {
  /** Province where the employer reports the work. */
  province: Province;
  pay: number;
  retirementPlan?: number;
  unionDues?: number;
  taxDeducted?: number;
  /** From the T4 slips. Left out: the engine estimates a full year with this employer. */
  cppDeducted?: number;
  cpp2Deducted?: number;
  eiDeducted?: number;
  /** Pay that CPP applied to (T4 box 26). Left out: pay spread evenly over the months CPP applied. */
  pensionablePay?: number;
  cppExempt?: boolean;
  eiExempt?: boolean;
}

export const INCOME_KINDS = [
  'tips', 'oas', 'gis', 'cppBenefits', 'cppDisability', 'pension', 'rrif', 'rrsp', 'eiRegular', 'eiSpecial', 'eligibleDividends', 'otherDividends',
  'interest', 'foreign', 'rental', 'capitalGains', 'supportReceived', 'taxableScholarships', 'workersCompensation', 'socialAssistance', 'other',
] as const;
export type IncomeKind = (typeof INCOME_KINDS)[number];

export const DEDUCTION_KINDS = ['rrsp', 'fhsa', 'moving', 'supportPaid', 'investmentCosts', 'otherEmploymentCosts', 'other'] as const;
export type DeductionKind = (typeof DEDUCTION_KINDS)[number];

export interface Adult {
  /** YYYY-MM-DD */
  birthDate: string;
  jobs?: Job[];
  /** Profit, or a loss as a negative number. */
  selfEmployment?: number;
  /** Actual dividends and full capital gains; the engine works out the taxable amounts. */
  income?: Partial<Record<IncomeKind, number>>;
  deductions?: Partial<Record<DeductionKind, number>>;
  /** Approved for the Disability Tax Credit. */
  disability?: boolean;
  /** Dependent on the partner because of a physical or mental impairment. */
  infirm?: boolean;
  tuition?: number;
  /** Unused federal tuition from earlier years. */
  tuitionCarriedForward?: number;
  studentLoanInterest?: number;
  homeBuyers?: number;
  /** Full-time student for more than 13 weeks. */
  fullTimeStudent?: boolean;
  /** Weeks in a full-time program, and other months in a part-time one. Used for the child care deduction. */
  studyWeeks?: number;
  partTimeStudyMonths?: number;
  /** Weeks, not counted above, when an impairment certified by a doctor, or prison, kept them from caring for children. */
  unableToCareWeeks?: number;
  /** Tax taken from pensions, benefits or other income. */
  otherTaxDeducted?: number;
  /** The part of `otherTaxDeducted` taken from pension income that can be split. It moves with the split. */
  pensionTaxDeducted?: number;
  /** Had less than one week of regular or fishing EI benefits in the previous 10 tax years, so none is repaid. */
  noRegularEiInTenYears?: boolean;
  instalments?: number;
  /** Months CPP applies, when it differs from what age alone implies. */
  cppMonths?: number;
}

/** A child of either adult who lives with them. */
export interface Child {
  birthDate: string;
  childcare?: number;
  /** Physical or mental impairment. */
  infirm?: boolean;
  /** Approved for the Disability Tax Credit. */
  disability?: boolean;
  netIncome?: number;
  /** In shared custody, set false when the other parent claims the credits for this child. */
  claimAsDependant?: boolean;
}

/** An adult relative who depends on the household because of an impairment. */
export interface Dependant {
  netIncome: number;
  relation: 'parent' | 'grandparent' | 'grandchild' | 'sibling' | 'other';
  livesWithYou: boolean;
  /** Approved for the Disability Tax Credit. */
  disability?: boolean;
}

/** Situations the engine does not calculate. Reported back as omissions. */
export type Situation = 'separated-in-year' | 'death-in-year' | 'medical-for-other-dependants';

export interface Household {
  residence: Province;
  /** One adult, or two who were a couple on 31 December. */
  adults: [Adult] | [Adult, Adult];
  children?: Child[];
  dependants?: Dependant[];
  situations?: Situation[];
  /** Paid for the adults and their children under 18. */
  medicalExpenses?: number;
  donations?: number;
}

/** Things this engine knows it left out, so the site can say so. */
export type Omission =
  | Situation | 'childcare-study-weeks' | 'ei-repayment-exemption' | 'pension-split-withholding' | 'dependant-own-credits'
  | 'provincial-tax' | 'provincial-basic' | 'provincial-tuition-carried' | 'age-credit-provincial' | 'quebec-work' | 'top-up-credit' | 'other-dividend-credit' | 'ei-repayment' | 'minimum-tax' | 'gis-high-income'
  | 'lift-credit' | 'medical-provincial' | 'disability-child-provincial' | 'ontario-child-care-credit' | 'foreign-tax-credit';

export interface Line {
  /** CRA line number, or a short name for a subtotal. */
  line: string;
  cents: number;
}

export interface AdultResult {
  totalIncome: number;
  netIncome: number;
  taxableIncome: number;
  /** Approximate when `quebec-work` is an omission. */
  federalTax: number;
  provincialTax: number | null;
  /** CPP on self-employment. */
  cppPayable: number;
  benefitRepayment: number;
  refundableCredits: number;
  totalPayable: number | null;
  taxPaid: number;
  /** Positive is a refund; negative is owed. */
  refund: number | null;
  /** Income kept after tax, contributions and required deductions at source. */
  cppAndEi: number;
  tuitionLeft: number;
  /** Twice the Ontario tax reduction amounts, less tax, is the reduction. Null outside Ontario. */
  ontarioReductionBase: number | null;
  lines: Line[];
}

export interface HouseholdResult {
  year: number;
  provisional: boolean;
  adults: AdultResult[];
  familyNetIncome: number;
  totalPayable: number | null;
  refund: number | null;
  choices: { childcareBy: number; creditsBy: number; medicalBy: number; donationsBy: number; pensionSplit: { from: number; cents: number } | null };
  omissions: Omission[];
}
