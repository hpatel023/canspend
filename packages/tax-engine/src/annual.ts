import { type CppResult, scheduleEight } from './cpp.ts';
import { Exact } from './exact.ts';
import type { Adult, AdultResult, Household, HouseholdResult, Line, Omission } from './household.ts';
import { INCOME_KINDS } from './household.ts';
import { type Table, federalBasicAmount, formulaTax, ontarioHealthPremium, ontarioSurtax, orZero, part } from './table.ts';

const HALF = Exact.rate('0.5');

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);
const ageAtYearEnd = (birthDate: string, year: number): number => year - Number(birthDate.slice(0, 4));

interface Choice {
  /** The partner who claims the credits that only one of them may use. */
  creditsBy: number;
  childcareBy: number;
  medicalBy: number;
  donationsBy: number;
  /** A single adult's eligible dependant (line 30400): a place in the list of relatives, or -1 for none. */
  dependant: number;
  /** The partner with more income claims child care for weeks the other studied or could not care for children. */
  childcareRelief: boolean;
  /** Positive: the first adult gives pension income to the second. Negative: the reverse. */
  split: number;
}

/** Everything about one adult that the choices do not change. */
interface Facts {
  adult: Adult;
  age: number;
  employment: number;
  working: number;
  cpp: CppResult;
  cppPaid: number;
  eiCredit: number;
  eiPaid: number;
  eiOverpaid: number;
  taxPaid: number;
  splittable: number;
  /** The part of `splittable` that still counts for a partner under 65. */
  splittableUnder65: number;
}

/** Children and adult dependants in one list, as the credits see them. */
interface Relative {
  adult: boolean;
  infirm: boolean;
  disability: boolean;
  netIncome: number;
  childcare: number;
  /** Nobody outside the household claims this person. */
  claimable: boolean;
  /** Meets the family and home conditions for line 30400. */
  eligible: boolean;
}

function listRelatives(household: Household, year: number): Relative[] {
  const children = (household.children ?? []).map((c): Relative => {
    const adult = ageAtYearEnd(c.birthDate, year) >= 18;
    const claimable = c.claimAsDependant !== false;
    return {
      adult, infirm: c.infirm ?? false, disability: c.disability ?? false, netIncome: c.netIncome ?? 0, childcare: c.childcare ?? 0,
      claimable, eligible: claimable && (!adult || (c.infirm ?? false)),
    };
  });
  const others = (household.dependants ?? []).map((d): Relative => ({
    adult: true, infirm: true, disability: d.disability ?? false, netIncome: d.netIncome, childcare: 0,
    claimable: true, eligible: d.livesWithYou && d.relation !== 'other',
  }));
  return [...children, ...others];
}

interface Income {
  total: number;
  netBeforeChildcare: number;
  net: number;
  taxable: number;
  childcare: number;
  repayment: number;
  splitIn: number;
  splitOut: number;
}

function cppMonths(adult: Adult, year: number): number {
  if (adult.cppMonths !== undefined) return adult.cppMonths;
  const age = ageAtYearEnd(adult.birthDate, year);
  const month = Number(adult.birthDate.slice(5, 7));
  if (age < 18 || age > 70) return 0;
  if (age === 18) return 12 - month;
  return age === 70 ? month : 12;
}

function gatherFacts(adult: Adult, federal: Table): Facts {
  const jobs = adult.jobs ?? [];
  const months = cppMonths(adult, federal.year);
  const share = Exact.of(months).over(Exact.of(12));
  const rate = federal.rate('cpp-base-rate').plus(federal.rate('cpp-first-rate'));
  const limit = part(federal.cents('ympe'), share);
  const upper = part(federal.cents('yampe'), share);
  const exemption = part(federal.cents('cpp-exemption'), share);
  const eiRate = federal.rate('ei-rate');
  const eiMax = federal.cents('ei-max');

  let pensionable = 0;
  let cpp = 0;
  let cpp2 = 0;
  let insurable = 0;
  let ei = 0;
  for (const job of jobs) {
    if (!job.cppExempt) {
      const counted = job.pensionablePay ?? part(job.pay, share);
      pensionable += Math.min(counted, federal.cents('yampe'));
      cpp += job.cppDeducted ?? part(orZero(Math.min(counted, limit) - exemption), rate);
      cpp2 += job.cpp2Deducted ?? part(orZero(Math.min(counted, upper) - limit), federal.rate('cpp-second-rate'));
    }
    if (!job.eiExempt) {
      insurable += Math.min(job.pay, eiMax);
      ei += job.eiDeducted ?? part(Math.min(job.pay, eiMax), eiRate);
    }
  }
  const self = adult.selfEmployment ?? 0;
  const schedule = scheduleEight({ months, employment: pensionable, deducted: cpp, deductedSecond: cpp2, selfEmployment: part(self, share) }, federal);
  const eiNeeded = part(Math.min(insurable, eiMax), eiRate);
  const age = ageAtYearEnd(adult.birthDate, federal.year);
  const pension = adult.income?.pension ?? 0;
  const employment = sum(jobs.map((j) => j.pay)) + (adult.income?.tips ?? 0);
  return {
    adult,
    age,
    employment,
    working: employment + (adult.income?.taxableScholarships ?? 0) + orZero(self),
    cpp: schedule,
    cppPaid: cpp + cpp2 + schedule.payable - schedule.overpaid,
    eiCredit: Math.min(ei, eiNeeded),
    eiPaid: ei,
    // Line 45000. A difference of $1 or less may not be refunded, so it is not promised.
    eiOverpaid: ei - eiNeeded > 100 ? ei - eiNeeded : 0,
    taxPaid: sum(jobs.map((j) => j.taxDeducted ?? 0)) + (adult.otherTaxDeducted ?? 0) + (adult.instalments ?? 0),
    splittable: pension + (age >= 65 ? (adult.income?.rrif ?? 0) : 0),
    splittableUnder65: pension,
  };
}

function calculateIncome(f: Facts, federal: Table, childcare: number, splitIn: number, splitOut: number): Income {
  const kinds = { ...f.adult.income };
  const of = (kind: (typeof INCOME_KINDS)[number]): number => kinds[kind] ?? 0;
  const eligible = of('eligibleDividends') + part(of('eligibleDividends'), federal.rate('dividend-eligible-gross-up'));
  const other = of('otherDividends') + part(of('otherDividends'), federal.rate('dividend-other-gross-up'));
  const exemptButCounted = of('gis') + of('workersCompensation') + of('socialAssistance');
  const plain = sum(
    (['oas', 'cppBenefits', 'cppDisability', 'pension', 'rrif', 'rrsp', 'eiRegular', 'eiSpecial', 'interest', 'foreign', 'rental', 'supportReceived', 'taxableScholarships', 'other'] as const).map(of),
  );
  const total =
    f.employment + (f.adult.selfEmployment ?? 0) + plain + eligible + other + part(orZero(of('capitalGains')), federal.rate('capital-gains-inclusion')) + exemptButCounted + splitIn;

  const jobs = f.adult.jobs ?? [];
  // An FHSA takes no more in one year than the year's room plus what was carried from the year before. More than that is not deducted.
  const claimed = { ...f.adult.deductions };
  if (claimed.fhsa !== undefined && federal.has('fhsa-year-limit')) claimed.fhsa = Math.min(claimed.fhsa, federal.cents('fhsa-year-limit') + (federal.has('fhsa-carry-limit') ? federal.cents('fhsa-carry-limit') : 0));
  const deductions =
    sum(jobs.map((j) => (j.retirementPlan ?? 0) + (j.unionDues ?? 0))) +
    sum(Object.values(claimed)) +
    f.cpp.selfDeduction + f.cpp.employmentDeduction + splitOut;
  const netBeforeChildcare = total - deductions;

  const before = netBeforeChildcare - childcare; // line 23400

  // Line 23500: EI first, then OAS on the income left.
  let eiBack = 0;
  if (of('eiRegular') > 0 && !f.adult.noRegularEiInTenYears && federal.has('ei-repayment-threshold')) {
    eiBack = part(Math.min(of('eiRegular'), orZero(before - federal.cents('ei-repayment-threshold'))), federal.rate('ei-repayment-rate'));
  }
  const seniorBenefits = of('oas') + of('gis');
  const oasBack = seniorBenefits > 0 ? Math.min(seniorBenefits, part(orZero(before - eiBack - federal.cents('oas-threshold')), federal.rate('oas-rate'))) : 0;
  const repayment = eiBack + oasBack;
  const net = orZero(before - repayment);
  return { total, netBeforeChildcare, net, taxable: orZero(net - exemptButCounted), childcare, repayment, splitIn, splitOut };
}

/** Credit amounts that a partner may be able to use. */
interface Transfer {
  offered: number;
  /** This year's tuition that may go to the partner. */
  tuition: number;
  /** Income still to be covered after the partner's own credits. */
  needed: number;
}

interface Credits {
  federalTax: number;
  provincialTax: number | null;
  ontarioReductionBase: number | null;
  lines: Line[];
  tuitionLeft: number;
  /** Tuition used from the partner. */
  tuitionTaken: number;
}

export class HouseholdCalculator {
  readonly #h: Household;
  readonly #federal: Table;
  readonly #ontario: Table | null;
  /** Another province or territory's numbers, for the shorter calculation by the payroll formula. */
  readonly #other: Table | null;
  /** British Columbia's numbers, when its own form can be filled in. */
  readonly #britishColumbia: Table | null;
  readonly #facts: readonly Facts[];
  readonly #relatives: readonly Relative[];
  readonly omissions = new Set<Omission>();

  constructor(household: Household, federal: Table, ontario: Table | null, other: Table | null = null) {
    this.#h = household;
    this.#federal = federal;
    this.#ontario = household.residence === 'on' ? ontario : null;
    this.#other = other && other.jurisdiction === household.residence && !['on', 'qc'].includes(household.residence) ? other : null;
    this.#britishColumbia = this.#other?.jurisdiction === 'bc' && this.#other.has('spouse') ? this.#other : null;
    this.#facts = household.adults.map((a) => gatherFacts(a, federal));
    this.#relatives = listRelatives(household, federal.year);
    this.#findOmissions();
  }

  #findOmissions(): void {
    const add = (condition: boolean, omission: Omission): void => {
      if (condition) this.omissions.add(omission);
    };
    const has = (kind: (typeof INCOME_KINDS)[number]): boolean => this.#h.adults.some((a) => (a.income?.[kind] ?? 0) > 0);
    const children = this.#h.children ?? [];
    const ontario = this.#ontario;
    add(!ontario && !this.#other, 'provincial-tax');
    add(this.#other !== null && !this.#britishColumbia, 'provincial-basic');
    add(this.#britishColumbia !== null && this.#h.adults.some((a) => (a.tuitionCarriedForward ?? 0) > 0), 'provincial-tuition-carried');
    add(this.#h.residence === 'qc' || this.#h.adults.some((a) => a.jobs?.some((j) => j.province === 'qc')), 'quebec-work');
    add(has('eiRegular') && !this.#federal.has('ei-repayment-threshold'), 'ei-repayment');
    add(has('foreign'), 'foreign-tax-credit');
    add(this.#h.residence === 'on' && children.some((c) => (c.childcare ?? 0) > 0), 'ontario-child-care-credit');
    for (const situation of this.#h.situations ?? []) this.omissions.add(situation);
    add(this.#h.adults.some((a) => (a.income?.eiRegular ?? 0) > 0 && a.noRegularEiInTenYears === undefined), 'ei-repayment-exemption');
    // A dependant's own credits come before a transfer. Only their basic amount is known here.
    add(this.#relatives.some((r) => r.disability && r.claimable && r.netIncome > federalBasicAmount(this.#federal, Exact.of(r.netIncome)).round()), 'dependant-own-credits');
    const studies = this.#h.adults.map((a) => (a.studyWeeks ?? 0) + (a.partTimeStudyMonths ?? 0) > 0);
    const weeksMissing = this.#h.adults.some((a) => (a.fullTimeStudent && a.studyWeeks === undefined) || (a.infirm && a.unableToCareWeeks === undefined));
    add(children.some((c) => (c.childcare ?? 0) > 0) && (weeksMissing || (studies.length === 2 && studies.every(Boolean))), 'childcare-study-weeks');
    if (!ontario) return;
    add(has('otherDividends') && !ontario.has('dividend-other-credit'), 'other-dividend-credit');
    add(!ontario.has('lift-max') && this.#facts.some((f) => f.employment > 0), 'lift-credit');
    add((this.#h.medicalExpenses ?? 0) > 0 && !ontario.has('medical-threshold'), 'medical-provincial');
    add(children.some((c) => c.disability) && !ontario.has('disability-child'), 'disability-child-provincial');
  }

  /** Household result for one set of choices. */
  evaluate(choice: Choice): { adults: AdultResult[]; score: number; tuitionLeft: number } {
    const f = this.#federal;
    const childcare = this.#childcare(choice);
    const incomes = this.#facts.map((facts, i) => {
      const out = i === 0 ? orZero(choice.split) : orZero(-choice.split);
      const received = i === 0 ? orZero(-choice.split) : orZero(choice.split);
      return calculateIncome(facts, f, childcare[i] ?? 0, received, out);
    });
    incomes.forEach((income, i) => {
      const facts = this.#facts[i];
      if ((facts?.adult.income?.gis ?? 0) > 0 && income.net > f.cents('oas-threshold')) this.omissions.add('gis-high-income');
      const investment = (facts?.adult.income?.capitalGains ?? 0) + (facts?.adult.income?.eligibleDividends ?? 0);
      if (investment > 0 && income.total > f.threshold(3)) this.omissions.add('minimum-tax');
    });

    const claimer = choice.creditsBy;
    const order = incomes.length === 2 ? [1 - claimer, claimer] : [0];
    const credits: Credits[] = [];
    const transfers: ({ federal: Transfer; provincial: Transfer } | undefined)[] = [];
    // The claimer goes second, because they may use what the partner has left.
    for (const i of order) {
      const partner = incomes.length === 2 ? 1 - i : null;
      const result = this.#credits(i, incomes, partner, i === claimer, choice, partner === null ? undefined : transfers[partner]);
      credits[i] = result.credits;
      transfers[i] = result.transfer;
    }

    const refundable = this.#refundable(incomes, choice);
    // Form T1032, step 5: tax taken from the pension moves with it.
    const giver = this.#facts[choice.split < 0 ? 1 : 0];
    const moved = choice.split !== 0 && giver && giver.splittable > 0
      ? part(giver.adult.pensionTaxDeducted ?? 0, Exact.of(Math.abs(choice.split)).over(Exact.of(giver.splittable)))
      : 0;
    const adults = this.#facts.map((facts, i): AdultResult => {
      const income = incomes[i];
      const credit = credits[i];
      if (!income || !credit) throw new Error('Missing adult');
      const extraLines = [...(refundable[i] ?? [])].map(([line, cents]) => ({ line, cents }));
      const extra = sum(extraLines.map((l) => l.cents));
      const gives = i === (choice.split < 0 ? 1 : 0);
      const taxPaid = facts.taxPaid + (gives ? -moved : moved);
      const taken = incomes.length === 2 ? (credits[1 - i]?.tuitionTaken ?? 0) : 0;
      const payable = credit.provincialTax === null ? null : credit.federalTax + credit.provincialTax + facts.cpp.payable + income.repayment;
      const backToYou = taxPaid + facts.cpp.overpaid + facts.eiOverpaid + extra;
      return {
        totalIncome: income.total,
        netIncome: income.net,
        taxableIncome: income.taxable,
        federalTax: credit.federalTax,
        provincialTax: credit.provincialTax,
        cppPayable: facts.cpp.payable,
        benefitRepayment: income.repayment,
        refundableCredits: extra,
        totalPayable: payable,
        taxPaid,
        refund: payable === null ? null : backToYou - payable,
        cppAndEi: facts.cppPaid + facts.eiPaid - facts.eiOverpaid,
        tuitionLeft: credit.tuitionLeft - taken,
        ontarioReductionBase: credit.ontarioReductionBase,
        lines: [
          { line: '15000', cents: income.total },
          { line: '21000', cents: income.splitOut },
          { line: '21400', cents: income.childcare },
          { line: '22200', cents: facts.cpp.selfDeduction },
          { line: '22215', cents: facts.cpp.employmentDeduction },
          { line: '23500', cents: income.repayment },
          { line: '23600', cents: income.net },
          { line: '26000', cents: income.taxable },
          ...credit.lines,
          ...extraLines.filter((l) => l.cents !== 0),
          { line: '44800', cents: facts.cpp.overpaid },
          { line: '45000', cents: facts.eiOverpaid },
        ],
      };
    });
    const score = sum(adults.map((a) => a.federalTax + (a.provincialTax ?? 0) + a.benefitRepayment - a.refundableCredits));
    return { adults, score, tuitionLeft: sum(adults.map((a) => a.tuitionLeft)) };
  }

  /** Income before child care, with a pension split applied. */
  #incomeBefore(split: number): { net: number; earned: number }[] {
    return this.#facts.map((x, i) => {
      const out = i === 0 ? orZero(split) : orZero(-split);
      const received = i === 0 ? orZero(-split) : orZero(split);
      const earned = x.working + (x.adult.income?.cppDisability ?? 0);
      return { net: calculateIncome(x, this.#federal, 0, received, out).netBeforeChildcare, earned };
    });
  }

  /** Form T778. The two-thirds and 2.5% below are printed on the form. */
  #childcare(choice: Choice): number[] {
    const f = this.#federal;
    const none = this.#facts.map(() => 0);
    const eligible = (this.#h.children ?? []).filter((c) => ageAtYearEnd(c.birthDate, f.year) <= 16 || c.infirm || c.disability);
    const paid = sum(eligible.map((c) => c.childcare ?? 0)); // 5
    if (paid === 0) return none;
    // Part B counts every eligible child, even one with no expenses.
    const limit = sum(
      eligible.map((c) => f.cents(c.disability ? 'childcare-disability' : ageAtYearEnd(c.birthDate, f.year) < 7 ? 'childcare-under-7' : 'childcare-7-to-16')),
    ); // 4
    const before = this.#incomeBefore(choice.split);
    const twoThirds = (cents: number): number => Exact.of(2 * orZero(cents)).over(Exact.of(3)).round();
    const earnedLimit = (i: number): number => twoThirds(before[i]?.earned ?? 0); // 6
    const basic = (i: number): number => Math.min(limit, paid, earnedLimit(i)); // 7
    const perWeek = part(limit, Exact.rate('0.025')); // 10 and 15; also the amount per month of part-time study
    const claimer = choice.childcareBy;
    const person = this.#facts[claimer]?.adult;
    const studied = Math.min(52, person?.studyWeeks ?? 0);
    const months = Math.min(12, person?.partTimeStudyMonths ?? 0);
    const amounts = [...none];
    if (this.#facts.length === 1) {
      const line9 = basic(0);
      // Part D: a student who is the only support, when earned income set the limit.
      const more = line9 === earnedLimit(0) ? Math.min(perWeek * (studied + months), limit - line9, paid - line9, twoThirds(before[0]?.net ?? 0)) : 0;
      amounts[0] = line9 + more;
      return amounts;
    }
    const higher = 1 - claimer;
    // Part C. With equal incomes there is no "person with the higher net income".
    const relief = choice.childcareRelief && before[0]?.net !== before[1]?.net
      ? Math.min(basic(higher), perWeek * (Math.min(52, studied + (person?.unableToCareWeeks ?? 0)) + months))
      : 0;
    amounts[higher] = relief;
    amounts[claimer] = orZero(basic(claimer) - relief);
    return amounts;
  }

  #credits(
    i: number,
    incomes: readonly Income[],
    partnerIndex: number | null,
    claims: boolean,
    choice: Choice,
    fromPartner: { federal: Transfer; provincial: Transfer } | undefined,
  ): { credits: Credits; transfer: { federal: Transfer; provincial: Transfer } } {
    const fed = this.#federal;
    const on = this.#ontario;
    const year = fed.year;
    const facts = this.#facts[i];
    const income = incomes[i];
    if (!facts || !income) throw new Error('Missing adult');
    const { adult } = facts;
    const partner = partnerIndex === null ? null : { income: incomes[partnerIndex], facts: this.#facts[partnerIndex] };
    const partnerNet = partner?.income?.net ?? 0;
    const partnerInfirm = partner?.facts?.adult.infirm ?? false;
    const children = this.#h.children ?? [];
    const relatives = this.#relatives;
    const single = partner === null;
    const lines: Line[] = [];
    const add = (line: string, cents: number): number => {
      if (cents !== 0) lines.push({ line, cents });
      return cents;
    };
    const senior = facts.age >= 65;
    const reducedByIncome = (table: Table): number =>
      senior ? orZero(table.cents('age') - part(orZero(income.net - table.cents('age-threshold')), table.rate('age-reduction-rate'))) : 0;

    // Part B: federal credits, in the order of the return.
    const basic = federalBasicAmount(fed, Exact.of(income.net)).round();
    const small = fed.cents('caregiver-small');
    const adultMax = fed.cents('caregiver-adult');
    const adultBase = adultMax + fed.cents('caregiver-threshold');
    const claimed = single ? relatives[choice.dependant] : undefined;
    // An adult has an impairment to be here, which adds the small caregiver amount to line 30400 and allows a top-up on 30425.
    const claimedAdult = claimed?.adult ? claimed : undefined;
    const spouse = !single && claims ? orZero(basic + (partnerInfirm ? small : 0) - partnerNet) : 0;
    const dependant = claimed ? orZero(basic + (claimedAdult ? small : 0) - claimed.netIncome) : 0;
    const adultAmount = (net: number): number => Math.min(adultMax, orZero(adultBase - net));
    const spouseCare = !single && claims && partnerInfirm ? orZero(adultAmount(partnerNet) - spouse) : 0;
    const dependantCare = claimedAdult ? orZero(adultAmount(claimedAdult.netIncome) - dependant) : 0;
    const otherAdults = relatives.filter((r) => r.adult && r.infirm && r.claimable && r !== claimed);
    const adultCare = claims ? sum(otherAdults.map((r) => adultAmount(r.netIncome))) : 0;
    const childCare = claims ? small * relatives.filter((r) => r.infirm && !r.adult && r.claimable).length : 0;
    const age = add('30100', reducedByIncome(fed));
    const family = add('30300', spouse) + add('30400', dependant) + add('30425', spouseCare + dependantCare) + add('30450', adultCare) + add('30500', childCare);
    add('30000', basic);

    const cppCredit = add('30800', facts.cpp.employmentCredit) + add('31000', facts.cpp.selfCredit);
    const eiCredit = add('31200', facts.eiCredit);
    const work = add('31260', Math.min(fed.cents('employment'), facts.employment));
    const home = add('31270', Math.min(fed.cents('home-buyers'), adult.homeBuyers ?? 0));
    const line96 = cppCredit + eiCredit + work + home;

    // Form T1032, step 4: which pension income counts for each partner.
    const giver = partner?.facts;
    const ownPension = facts.splittable - income.splitOut;
    let receivedPension = income.splitIn;
    if (income.splitIn > 0 && facts.age < 65 && giver && giver.age >= 65) {
      receivedPension = Math.min(income.splitIn, part(giver.splittableUnder65, HALF));
    }
    const pensionIncome = ownPension + receivedPension;
    const pension = add('31400', Math.min(fed.cents('pension-income'), pensionIncome));
    const disability = add('31600', adult.disability ? fed.cents('disability') : 0);
    const supplement = (table: Table, r: Relative): number =>
      !r.adult && table.has('disability-child')
        ? orZero(table.cents('disability-child') - orZero(r.childcare - table.cents('disability-care-threshold')))
        : 0;
    // Worksheets for lines 31800 and 58480: only what the dependant does not need for their own tax.
    const dependantDisability = (table: Table, ownBasic: (r: Relative) => number): number =>
      claims
        ? sum(relatives.filter((r) => r.disability && r.claimable).map((r) => {
            const most = table.cents('disability') + supplement(table, r);
            return Math.min(most, orZero(most + ownBasic(r) - r.netIncome));
          }))
        : 0;
    const transferredDisability = add('31800', dependantDisability(fed, (r) => federalBasicAmount(fed, Exact.of(r.netIncome)).round()));
    const line101 = basic + age + family + line96 + pension + disability + transferredDisability;

    // Schedule 11: only as much tuition as it takes to bring tax to zero.
    const bracketTax = fed.bracketTax(income.taxable);
    const covered = income.taxable <= fed.threshold(1) ? income.taxable : Exact.of(bracketTax).over(fed.lowestRate).round();
    const room = orZero(covered - line101);
    const oldTuition = Math.min(adult.tuitionCarriedForward ?? 0, room);
    const newTuition = Math.min(adult.tuition ?? 0, room - oldTuition);
    const tuition = add('32300', oldTuition + newTuition);
    const interest = add('31900', adult.studentLoanInterest ?? 0);

    const medicalPaid = choice.medicalBy === i ? (this.#h.medicalExpenses ?? 0) : 0;
    const medicalFor = (table: Table): number =>
      medicalPaid > 0 && table.has('medical-threshold')
        ? orZero(medicalPaid - Math.min(table.cents('medical-threshold'), part(income.net, table.rate('medical-rate'))))
        : 0;
    const medical = add('33200', medicalFor(fed));

    // Schedule 2: credits the partner could not use. Tuition can be kept for later, so take only what lowers tax now.
    const unused = (t: Transfer | undefined): number => (t && claims ? orZero(t.offered - t.needed) : 0);
    const spare = fromPartner?.federal;
    const otherSpare = unused(spare);
    const spareTuition = spare && claims ? orZero(spare.offered + spare.tuition - spare.needed) - otherSpare : 0;
    const tuitionTaken = Math.min(spareTuition, orZero(covered - line101 - tuition - interest - medical - otherSpare));
    const transferred = add('32600', otherSpare + tuitionTaken);
    const line335 = line101 + tuition + interest + transferred + medical;
    const line338 = part(line335, fed.lowestRate);

    // Schedule 9.
    const gifts = choice.donationsBy === i ? Math.min(this.#h.donations ?? 0, part(income.net, fed.rate('donation-income-limit'))) : 0;
    const firstGifts = Math.min(gifts, fed.cents('donation-first'));
    const moreGifts = gifts - firstGifts;
    const topGifts = Math.min(moreGifts, orZero(income.taxable - fed.threshold(4)));
    const firstGiftCredit = part(firstGifts, fed.lowestRate);
    const donations = add('34900', part(topGifts, fed.rate('donation-top-rate')) + part(moreGifts - topGifts, fed.rate('donation-rate')) + firstGiftCredit);

    const topUpBase = orZero(line338 + firstGiftCredit - fed.bracketTax(fed.threshold(1)));
    if (topUpBase > 0 && !fed.has('top-up-rate')) this.omissions.add('top-up-credit');
    const topUp = add('34990', topUpBase > 0 && fed.has('top-up-rate') ? part(topUpBase, fed.rate('top-up-rate')) : 0);
    const totalCredits = line338 + donations + topUp;
    lines.push({ line: '35000', cents: totalCredits });

    const eligible = adult.income?.eligibleDividends ?? 0;
    const other = adult.income?.otherDividends ?? 0;
    const taxableEligible = eligible + part(eligible, fed.rate('dividend-eligible-gross-up'));
    const taxableOther = other + part(other, fed.rate('dividend-other-gross-up'));
    const dividendCredit = add('40425', part(taxableEligible, fed.rate('dividend-eligible-credit')) + part(taxableOther, fed.rate('dividend-other-credit')));
    const federalTax = orZero(bracketTax - totalCredits - dividendCredit);
    lines.push({ line: '42000', cents: federalTax });

    const transfer = {
      federal: {
        offered: age + childCare + pension + disability,
        tuition: orZero(Math.min(adult.tuition ?? 0, fed.cents('tuition-transfer')) - newTuition),
        needed: orZero(covered - basic - line96 - tuition),
      },
      provincial: { offered: 0, tuition: 0, needed: 0 },
    };
    const tuitionLeft = (adult.tuition ?? 0) + (adult.tuitionCarriedForward ?? 0) - tuition;
    const bc = this.#britishColumbia;
    if (!on && !bc && this.#other) {
      // Other provinces and territories: the rates, the basic personal amount and the CPP and EI credits, as an employer works it out.
      const provincialTax = add('provincial-tax', formulaTax(this.#other, fed, Exact.of(income.taxable), undefined, Exact.of(cppCredit + eiCredit)).round());
      return { credits: { federalTax, provincialTax, ontarioReductionBase: null, lines, tuitionLeft, tuitionTaken }, transfer };
    }
    const p = on ?? bc;
    if (!p) return { credits: { federalTax, provincialTax: null, ontarioReductionBase: null, lines, tuitionLeft, tuitionTaken }, transfer };

    // Forms ON428 and BC428, part B. The two follow the same lines, with their own amounts.
    if (senior && !p.has('age-reduction-rate') && income.net > p.cents('age-threshold')) this.omissions.add('age-credit-provincial');
    const pAge = add('58080', p.has('age-reduction-rate') ? reducedByIncome(p) : senior && income.net <= p.cents('age-threshold') ? p.cents('age') : 0);
    const claim = (net: number): number => Math.min(p.cents('spouse'), orZero(p.cents('spouse-base') - net));
    const pSpouse = add('58120', !single && claims ? claim(partnerNet) : 0);
    const pDependant = add('58160', claimed ? claim(claimed.netIncome) : 0);
    const care = (net: number): number => Math.min(p.cents('caregiver'), orZero(p.cents('caregiver-base') - net));
    // Form TD1ON lists the relatives Ontario covers, without a spouse. British Columbia covers a spouse too, like federal line 30425.
    const pCare = add(
      bc ? '58175' : '58185',
      (claims ? sum(otherAdults.map((r) => care(r.netIncome))) : 0) + (claimedAdult ? orZero(care(claimedAdult.netIncome) - pDependant) : 0) + (bc && !single && claims && partnerInfirm ? orZero(care(partnerNet) - pSpouse) : 0),
    );
    const pPension = add('58360', Math.min(p.cents('pension-income'), pensionIncome));
    const pDisability = add('58440', adult.disability ? p.cents('disability') : 0);
    const pChildDisability = add('58480', dependantDisability(p, () => p.cents('basic-personal')));
    const pBasic = p.cents('basic-personal');
    const pBracketTax = p.bracketTax(income.taxable);
    const pCovered = income.taxable <= p.threshold(1) ? income.taxable : Exact.of(pBracketTax).over(p.lowestRate).round();
    const pMedical = add('58769', medicalFor(p));
    const beforeTuition = pBasic + pAge + pSpouse + pDependant + pCare + cppCredit + eiCredit + pPension + pDisability + pChildDisability;
    // Ontario ended its tuition credit. Schedule BC(S11) works like the federal one; amounts carried from earlier years are not known here.
    const pTuition = add('58560', bc ? Math.min(adult.tuition ?? 0, orZero(pCovered - beforeTuition)) : 0);
    const pSpare = fromPartner?.provincial;
    const pOtherSpare = unused(pSpare);
    const pSpareTuition = pSpare && claims ? orZero(pSpare.offered + pSpare.tuition - pSpare.needed) - pOtherSpare : 0;
    const pTransferred = add('58640', pOtherSpare + Math.min(pSpareTuition, orZero(pCovered - beforeTuition - pTuition - interest - pMedical - pOtherSpare)));
    const pAmounts = beforeTuition + pTuition + interest + pTransferred + pMedical;
    const pTopGifts = bc ? Math.min(moreGifts, orZero(income.taxable - bc.threshold(6))) : 0;
    const pCredits = part(pAmounts, p.lowestRate) + part(firstGifts, p.lowestRate) + (bc ? part(pTopGifts, bc.rate('donation-top-rate')) : 0) + part(moreGifts - pTopGifts, p.rate('donation-rate'));
    add('61500', pCredits);
    transfer.provincial = {
      offered: pAge + pPension + pDisability,
      tuition: bc ? orZero(Math.min(adult.tuition ?? 0, bc.cents('tuition-transfer')) - pTuition) : 0,
      needed: orZero(pCovered - pBasic - cppCredit - eiCredit - pTuition),
    };
    const pDividends =
      part(taxableEligible, p.rate('dividend-eligible-credit')) + (p.has('dividend-other-credit') ? part(taxableOther, p.rate('dividend-other-credit')) : 0);

    if (bc) {
      // Form BC428, part C: the dividend credit, then the tax reduction on net income.
      const left = orZero(pBracketTax - pCredits - add('61520', pDividends));
      const most = orZero(bc.cents('reduction-max') - part(orZero(income.net - bc.cents('reduction-from')), bc.rate('reduction-rate')));
      const provincialTax = left - add('bc-tax-reduction', Math.min(left, most));
      lines.push({ line: '42800', cents: provincialTax });
      return { credits: { federalTax, provincialTax, ontarioReductionBase: null, lines, tuitionLeft, tuitionTaken }, transfer };
    }
    if (!on) throw new Error('Missing provincial table');

    // Part C.
    const line61 = orZero(pBracketTax - pCredits);
    const surtax = add('surtax', ontarioSurtax(on, Exact.of(line61)).round());
    const onDividends = add('61520', pDividends);
    const line73 = orZero(line61 + surtax - onDividends);
    const young = children.filter((c) => ageAtYearEnd(c.birthDate, year) <= 18).length;
    const impaired = children.filter((c) => c.infirm || c.disability).length + (this.#h.dependants ?? []).length;
    // Only the partner with the higher net income may count dependants here.
    const countsDependants = income.net > partnerNet || (income.net === partnerNet && claims) || single;
    const personal = on.cents('reduction-basic') + (countsDependants ? (young + impaired) * on.cents('reduction-dependant') : 0);
    const reduction = Math.min(line73, orZero(2 * personal - line73));
    if (reduction > 0) lines.push({ line: 'ontario-tax-reduction', cents: reduction });
    const line84 = line73 - reduction;
    let lift = 0;
    if (on.has('lift-max') && facts.employment > 0) {
      const over = Math.max(orZero(income.net - on.cents('lift-single-threshold')), single ? 0 : orZero(income.net + partnerNet - on.cents('lift-family-threshold')));
      lift = Math.min(line84, orZero(Math.min(on.cents('lift-max'), part(facts.employment, on.lowestRate)) - part(over, on.rate('lift-reduction-rate'))));
    }
    add('62140', lift);
    const health = add('ontario-health-premium', ontarioHealthPremium(on, Exact.of(income.taxable)).round());
    const provincialTax = line84 - lift + health;
    lines.push({ line: '42800', cents: provincialTax });
    return { credits: { federalTax, provincialTax, ontarioReductionBase: 2 * personal, lines, tuitionLeft, tuitionTaken }, transfer };
  }

  /** Canada workers benefit (Schedule 6) and the refundable medical expense supplement (line 45200). */
  #refundable(incomes: readonly Income[], choice: Choice): Map<string, number>[] {
    const f = this.#federal;
    const totals = incomes.map(() => new Map<string, number>());
    const add = (i: number, cents: number, line = '45300'): void => {
      totals[i]?.set(line, (totals[i].get(line) ?? 0) + cents);
    };
    const familyNet = sum(incomes.map((x) => x.net));

    // Alberta, Quebec and Nunavut use different amounts.
    if (!['ab', 'qc', 'nu'].includes(this.#h.residence)) {
      const child = (this.#h.children ?? []).some((c) => ageAtYearEnd(c.birthDate, f.year) < 19);
      const couple = this.#facts.length === 2;
      const qualifies = this.#facts.map((x) => (x.age >= 19 || couple || child) && (!x.adult.fullTimeStudent || child));
      const team = this.#facts.map((_, i) => i).filter((i) => qualifies[i]);
      if (team.length > 0) {
        const working = team.map((i) => this.#facts[i]?.working ?? 0);
        const net = team.map((i) => incomes[i]?.net ?? 0);
        const lowest = team.length === 2 && (working[1] ?? 0) < (working[0] ?? 0) ? 1 : 0;
        const equal = team.length === 2 && working[0] === working[1];
        const exemptionFor = (k: number): number => Math.min(working[k] ?? 0, net[k] ?? 0, f.cents('cwb-second-earner'));
        // On a tie the schedule uses the partner; the larger exemption keeps the result the same either way round.
        const exemption = team.length < 2 ? 0 : equal ? Math.max(exemptionFor(0), exemptionFor(1)) : exemptionFor(lowest);
        const adjusted = sum(net) - exemption;
        const size = team.length === 2 || child ? 'family' : 'single';
        const reduce = (from: string, rate: string): number => part(orZero(adjusted - f.cents(from)), f.rate(rate));
        const basic = orZero(Math.min(part(orZero(sum(working) - f.cents('cwb-start')), f.rate('cwb-rate')), f.cents(`cwb-${size}`)) - reduce(`cwb-${size}-threshold`, 'cwb-reduction-rate'));
        add(team[team.length === 2 ? 1 - lowest : 0] ?? 0, basic);
        const both = team.length === 2 && team.every((i) => this.#facts[i]?.adult.disability);
        for (const i of team) {
          if (!this.#facts[i]?.adult.disability) continue;
          const built = Math.min(part(orZero(this.#facts[i].working - f.cents('cwb-disability-start')), f.rate('cwb-rate')), f.cents('cwb-disability'));
          add(i, orZero(built - reduce(`cwb-disability-${size}-threshold`, both ? 'cwb-disability-couple-rate' : 'cwb-reduction-rate')));
        }
      }
    }

    const i = choice.medicalBy;
    const facts = this.#facts[i];
    const income = incomes[i];
    const paid = this.#h.medicalExpenses ?? 0;
    if (facts && income && paid > 0 && facts.age >= 18) {
      const claim = orZero(paid - Math.min(f.cents('medical-threshold'), part(income.net, f.rate('medical-rate'))));
      const costs = sum((facts.adult.jobs ?? []).map((j) => (j.retirementPlan ?? 0) + (j.unionDues ?? 0))) + (facts.adult.deductions?.otherEmploymentCosts ?? 0);
      const earned = orZero(facts.employment - costs) + orZero(facts.adult.selfEmployment ?? 0);
      if (earned >= f.cents('medical-supplement-earnings')) {
        const most = Math.min(part(claim, f.rate('medical-supplement-rate')), f.cents('medical-supplement'));
        add(i, orZero(most - part(orZero(familyNet - f.cents('medical-supplement-threshold')), f.rate('medical-supplement-reduction-rate'))), '45200');
      }
    }
    return totals;
  }

  /** Income before childcare decides who must claim it: normally the partner with less. */
  childcareClaimants(split: number): number[] {
    if (this.#facts.length === 1) return [0];
    const [a, b] = this.#incomeBefore(split).map((x) => x.net);
    if (a === b) return [0, 1];
    return [(a ?? 0) < (b ?? 0) ? 0 : 1];
  }

  /** Whom a single adult could claim on line 30400, and nobody: an adult may be worth more as a caregiver claim alone. */
  dependantChoices(): number[] {
    if (this.#facts.length === 2) return [-1];
    return [...this.#relatives.flatMap((r, i) => (r.eligible ? [i] : [])), -1];
  }

  /** Whether the partner with more income could claim some child care. */
  childcareReliefChoices(): boolean[] {
    const possible = this.#facts.length === 2 && this.#h.adults.some((a) => (a.studyWeeks ?? 0) + (a.partTimeStudyMonths ?? 0) + (a.unableToCareWeeks ?? 0) > 0);
    return possible ? [false, true] : [false];
  }

  /** The most pension income each adult may give the other: half. */
  splitLimits(): [number, number] {
    const most = (i: number): number => (this.#facts.length === 2 ? Exact.of(this.#facts[i]?.splittable ?? 0).over(Exact.of(2)).floor() : 0);
    return [most(0), most(1)];
  }
}

/** Calculates the year's return for a household, choosing the best allowed way to share credits between partners. */
/** `other` holds the numbers of the province or territory of residence when that is not Ontario or Quebec. */
export function calculateYear(household: Household, federal: Table, ontario: Table | null, other: Table | null = null): HouseholdResult {
  if ((ontario && ontario.year !== federal.year) || (other && other.year !== federal.year)) throw new Error('Federal and provincial data are for different years');
  const calculator = new HouseholdCalculator(household, federal, ontario, other);
  const people = household.adults.length === 2 ? [0, 1] : [0];
  const medical = (household.medicalExpenses ?? 0) > 0 ? people : [0];
  const donors = (household.donations ?? 0) > 0 ? people : [0];

  type Found = { choice: Choice; score: number; tuitionLeft: number };
  // Lowest cost first, then more tuition kept for later, then the smaller pension split.
  const beats = (a: Found, b: Found): boolean => {
    if (a.score !== b.score) return a.score < b.score;
    if (a.tuitionLeft !== b.tuitionLeft) return a.tuitionLeft > b.tuitionLeft;
    return Math.abs(a.choice.split) < Math.abs(b.choice.split);
  };
  const best = (splits: readonly number[]): Found => {
    const choices = splits.flatMap((split) =>
      calculator.childcareClaimants(split).flatMap((childcareBy) =>
        calculator.childcareReliefChoices().flatMap((childcareRelief) =>
          calculator.dependantChoices().flatMap((dependant) =>
            people.flatMap((creditsBy) =>
              medical.flatMap((medicalBy) =>
                donors.map((donationsBy): Choice => ({ split, childcareBy, childcareRelief, dependant, creditsBy, medicalBy, donationsBy })),
              ),
            ),
          ),
        ),
      ),
    );
    let found: Found | undefined;
    for (const choice of choices) {
      const { score, tuitionLeft } = calculator.evaluate(choice);
      const next = { choice, score, tuitionLeft };
      if (!found || beats(next, found)) found = next;
    }
    if (!found) throw new Error('No choice to evaluate');
    return found;
  };

  // Try every 2.5% of the allowed split in both directions, then look closely around the best one.
  const [first, second] = calculator.splitLimits();
  const at = (limit: number, k: number, of: number): number => Exact.of(limit).times(Exact.of(k)).over(Exact.of(of)).round();
  const steps = Array.from({ length: 21 }, (_, k) => k);
  const coarse = [0, ...(first > 0 ? steps.map((k) => at(first, k, 20)) : []), ...(second > 0 ? steps.map((k) => -at(second, k, 20)) : [])];
  let chosen = best([...new Set(coarse)]);
  if (first + second > 0) {
    // Negative splits go from the second adult to the first. Around zero, look both ways.
    const middle = chosen.choice.split;
    const width = middle < 0 ? at(second, 1, 20) : middle > 0 ? at(first, 1, 20) : Math.max(at(first, 1, 20), at(second, 1, 20));
    const near = Array.from({ length: 21 }, (_, k) => Math.max(-second, Math.min(first, middle + (k < 10 ? -at(width, 10 - k, 10) : at(width, k - 10, 10)))));
    const refined = best([...new Set(near)]);
    if (beats(refined, chosen)) chosen = refined;
  }

  const giver = household.adults[chosen.choice.split < 0 ? 1 : 0];
  if (chosen.choice.split !== 0 && (giver?.otherTaxDeducted ?? 0) > 0 && giver?.pensionTaxDeducted === undefined) calculator.omissions.add('pension-split-withholding');
  // Quebec work changes CPP, EI and the tax withheld, so no amount that depends on them is shown.
  const hidden = { provincialTax: null, totalPayable: null, refund: null };
  const adults = calculator
    .evaluate(chosen.choice)
    .adults.map((a) => (calculator.omissions.has('quebec-work') ? { ...a, ...hidden, lines: a.lines.filter((l) => l.line !== '42800') } : a));
  const known = adults.flatMap((a) => (a.totalPayable === null ? [] : [a.totalPayable]));
  const refunds = adults.flatMap((a) => (a.refund === null ? [] : [a.refund]));
  const complete = known.length === adults.length;
  const { split, childcareBy, creditsBy, medicalBy, donationsBy } = chosen.choice;
  return {
    year: federal.year,
    provisional: federal.provisional,
    adults,
    familyNetIncome: sum(adults.map((a) => a.netIncome)),
    totalPayable: complete ? sum(known) : null,
    refund: complete ? sum(refunds) : null,
    choices: { childcareBy, creditsBy, medicalBy, donationsBy, pensionSplit: split === 0 ? null : { from: split > 0 ? 0 : 1, cents: Math.abs(split) } },
    omissions: [...calculator.omissions].sort(),
  };
}
