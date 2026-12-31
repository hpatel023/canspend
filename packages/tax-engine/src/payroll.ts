import { Exact } from './exact.ts';
import type { Province } from './household.ts';
import { type Table, federalBasicAmount, formulaTax, ontarioHealthPremium, ontarioSurtax } from './table.ts';

/** One paycheque. All amounts are cents. Based on CRA guide T4127, option 1. */
export interface PayInput {
  /** Province or territory of employment. Quebec returns federal deductions only; Revenu Québec sets the provincial part. */
  province: Province;
  periodsPerYear: number;
  /** Regular pay for the period, including taxable benefits. */
  pay: number;
  bonus?: number;
  /** Bonuses paid earlier this year, and the enhanced CPP taken from them (left out: estimated). */
  earlierBonuses?: number;
  earlierBonusEnhancedCpp?: number;
  /** The latest regular pay, when a bonus is paid on its own. Without it, the bonus is taxed as the only income. */
  usualPay?: number;
  /** Registered pension plan and RRSP contributions taken from regular pay. */
  retirementSavings?: number;
  unionDues?: number;
  /** TD1 total claim amounts. Left out: the basic personal amount. */
  federalClaim?: number;
  provincialClaim?: number;
  /** Ontario: dependants under 19 or with a disability, from form TD1ON. */
  ontarioDependants?: number;
  extraTax?: number;
  cppExempt?: boolean;
  eiExempt?: boolean;
  /** Months of the year in which CPP or QPP applies. */
  cppMonths?: number;
  /** Totals with this employer before this paycheque. */
  yearToDate?: { pensionable?: number; cpp?: number; cpp2?: number; ei?: number; qpip?: number };
}

export interface Step {
  id: string;
  cents: number;
}

export interface PayResult {
  /** CPP, or QPP in Quebec. */
  cpp: number;
  cpp2: number;
  ei: number;
  qpip: number;
  federalTax: number;
  /** Null when this engine cannot calculate it yet. */
  provincialTax: number | null;
  /** Null when provincial tax is missing. */
  takeHome: number | null;
  steps: Step[];
}

/** `provincial` holds the numbers of the province of employment. For Quebec it is not read. */
export function calculatePay(input: PayInput, federal: Table, provincial: Table): PayResult {
  const quebec = input.province === 'qc';
  if (!quebec && provincial.jurisdiction !== input.province) throw new Error(`The tax table is for ${provincial.jurisdiction}, not ${input.province}`);
  if (!quebec && provincial.year !== federal.year) throw new Error('Federal and provincial data are for different years');
  const ontario = provincial;
  const periods = Exact.of(input.periodsPerYear);
  const bonus = input.bonus ?? 0;
  const gross = input.pay + bonus;
  const savings = input.retirementSavings ?? 0;
  const dues = input.unionDues ?? 0;
  const ytd = { pensionable: 0, cpp: 0, cpp2: 0, ei: 0, qpip: 0, ...input.yearToDate };
  const earlier = input.earlierBonuses ?? 0;
  const usual = input.pay === 0 && bonus > 0 ? (input.usualPay ?? 0) : input.pay;
  for (const amount of [input.pay, bonus, savings, dues, earlier, usual, input.earlierBonusEnhancedCpp ?? 0]) {
    if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError('Pay amounts must be whole cents, zero or more');
  }
  if (!Number.isSafeInteger(input.periodsPerYear) || input.periodsPerYear < 1) throw new RangeError('Invalid pay frequency');

  // Chapter 6: CPP or QPP.
  const baseRate = federal.rate(quebec ? 'qpp-base-rate' : 'cpp-base-rate');
  const firstRate = federal.rate('cpp-first-rate');
  const secondRate = federal.rate('cpp-second-rate');
  const totalRate = baseRate.plus(firstRate);
  const months = Exact.of(input.cppExempt ? 0 : (input.cppMonths ?? 12)).over(Exact.of(12));
  const ympe = Exact.of(federal.cents('ympe'));
  const contributory = ympe.minus(Exact.of(federal.cents('cpp-exemption')));
  const exemption = Exact.of(Exact.of(federal.cents('cpp-exemption')).over(periods).floor());
  const cppRoom = contributory.times(totalRate).times(months).minus(Exact.of(ytd.cpp)).orZero();
  const cppBeforeLimit = Exact.of(gross).minus(exemption).orZero().times(totalRate);
  const cpp = cppBeforeLimit.min(cppRoom).round();

  const secondRoom = Exact.of(federal.cents('yampe')).minus(ympe).times(secondRate).times(months).minus(Exact.of(ytd.cpp2)).orZero();
  const pensionableSoFar = Exact.of(ytd.pensionable);
  const aboveFirstLimit = pensionableSoFar.plus(Exact.of(gross)).minus(pensionableSoFar.max(ympe.times(months))).orZero();
  const cpp2 = aboveFirstLimit.times(secondRate).min(secondRoom).round();

  // Chapter 7: EI, and QPIP in Quebec.
  const eiRate = federal.rate(quebec ? 'ei-rate-qc' : 'ei-rate');
  const eiMax = Exact.of(Exact.of(federal.cents('ei-max')).times(eiRate).round());
  const eiOn = (cents: number): number => (input.eiExempt ? 0 : Exact.of(cents).times(eiRate).round());
  const ei = Exact.of(eiOn(gross)).min(eiMax.minus(Exact.of(ytd.ei)).orZero()).round();
  const qpipRate = quebec ? federal.rate('qpip-rate') : Exact.ZERO;
  const qpipMax = quebec ? Exact.of(Exact.of(federal.cents('qpip-max')).times(qpipRate).round()) : Exact.ZERO;
  const qpipOn = (cents: number): number => Exact.of(cents).times(qpipRate).round();
  const qpip = Exact.of(qpipOn(gross)).min(qpipMax.minus(Exact.of(ytd.qpip)).orZero()).round();

  // Chapter 4, step 1: taxable income. The enhanced part of CPP is a deduction, shared between pay and bonus.
  const enhanced = Exact.of(Exact.of(cpp).times(firstRate).over(totalRate).plus(Exact.of(cpp2)).round());
  const share = (cents: number): Exact => (gross === 0 ? Exact.ZERO : Exact.of(enhanced.times(Exact.of(cents)).over(Exact.of(gross)).round()));
  const regularIncome = periods.times(Exact.of(input.pay - savings - dues).minus(share(input.pay))).orZero();
  const bonusIncome = Exact.of(bonus).minus(share(bonus)).orZero();
  const earlierEnhanced = Exact.of(input.earlierBonusEnhancedCpp ?? (input.cppExempt ? 0 : Exact.of(earlier).times(firstRate).round()));
  const earlierIncome = Exact.of(earlier).minus(earlierEnhanced).orZero();
  const usualEnhanced = Exact.of(input.cppExempt ? 0 : Exact.of(usual).minus(exemption).orZero().times(firstRate).round());
  // "If I = 0, use the most recent I."
  const yearIncome = usual === input.pay ? regularIncome : periods.times(Exact.of(usual).minus(usualEnhanced)).orZero();

  // Credits for contributions use the annual maximum once it has been reached.
  const baseShare = baseRate.over(totalRate);
  const cppBaseMax = contributory.times(baseRate).times(months);
  const reachedCpp = !cppRoom.isMoreThan(cppBeforeLimit);
  const reachedEi = !input.eiExempt && ytd.ei + eiOn(gross) >= eiMax.round();
  const reachedQpip = ytd.qpip + qpipOn(gross) >= qpipMax.round();
  const cppRegular = (pay: number): Exact => Exact.of(input.cppExempt ? 0 : Exact.of(pay).minus(exemption).orZero().times(totalRate).round());

  const contributionCredits = (pay: number, bonuses: readonly number[]): Exact => {
    const each = (on: (cents: number) => number): Exact => bonuses.reduce((total, cents) => total.plus(Exact.of(on(cents))), Exact.ZERO);
    const cppExtra = each((cents) => (input.cppExempt ? 0 : Exact.of(cents).times(totalRate).round()));
    const cppYear = reachedCpp ? cppBaseMax : periods.times(cppRegular(pay)).plus(cppExtra).times(baseShare).min(cppBaseMax);
    const eiYear = reachedEi ? eiMax : periods.times(Exact.of(eiOn(pay))).plus(each(eiOn)).min(eiMax);
    const qpipYear = reachedQpip ? qpipMax : periods.times(Exact.of(qpipOn(pay))).plus(each(qpipOn)).min(qpipMax);
    return cppYear.plus(eiYear).plus(qpipYear);
  };

  const annualTax = (income: Exact, pay: number, bonuses: readonly number[]): { federal: Exact; provincial: Exact } => {
    const credits = contributionCredits(pay, bonuses);
    const employment = periods.times(Exact.of(pay)).plus(Exact.of(bonuses.reduce((a, b) => a + b, 0))).min(Exact.of(federal.cents('employment')));
    const claim = input.federalClaim === undefined ? federalBasicAmount(federal, income) : Exact.of(input.federalClaim);
    const f = federal.payrollBracket(income);
    const basic = income.times(f.rate).minus(Exact.of(f.constant)).minus(claim.plus(credits).plus(employment).times(federal.lowestRate)).orZero();
    if (quebec) return { federal: basic.minus(basic.times(federal.rate('quebec-abatement'))), provincial: Exact.ZERO };
    if (input.province !== 'on') return { federal: basic, provincial: formulaTax(provincial, federal, income, input.provincialClaim === undefined ? undefined : Exact.of(input.provincialClaim), credits) };

    const p = ontario.payrollBracket(income);
    const provincialClaim = Exact.of(input.provincialClaim ?? ontario.cents('basic-personal'));
    const tax = income.times(p.rate).minus(Exact.of(p.constant)).minus(provincialClaim.plus(credits).times(ontario.lowestRate)).orZero();
    const withSurtax = tax.plus(ontarioSurtax(ontario, tax));
    const personal = Exact.of(ontario.cents('reduction-basic') + ontario.cents('reduction-dependant') * (input.ontarioDependants ?? 0));
    const reduction = personal.times(Exact.of(2)).minus(withSurtax).orZero().min(withSurtax);
    return { federal: basic, provincial: withSurtax.minus(reduction).plus(ontarioHealthPremium(ontario, income)) };
  };

  const regular = annualTax(regularIncome, input.pay, []);
  let federalTax = regular.federal.over(periods);
  let provincialTax = regular.provincial.over(periods);
  if (bonus > 0) {
    const without = yearIncome.plus(earlierIncome);
    const total = without.plus(bonusIncome);
    if (total.isMoreThan(Exact.of(federal.cents('small-income-limit')))) {
      const all = annualTax(total, usual, [bonus, earlier]);
      const before = annualTax(without, usual, [earlier]);
      federalTax = federalTax.plus(all.federal.minus(before.federal));
      provincialTax = provincialTax.plus(all.provincial.minus(before.provincial));
    } else {
      federalTax = federalTax.plus(Exact.of(bonus).times(federal.rate(quebec ? 'small-income-rate-qc' : 'small-income-rate')));
    }
  }
  const federalCents = federalTax.round() + (input.extraTax ?? 0);
  const provincialCents = quebec ? null : provincialTax.round();
  const otherDeductions = cpp + cpp2 + ei + qpip + federalCents + savings + dues;
  return {
    cpp,
    cpp2,
    ei,
    qpip,
    federalTax: federalCents,
    provincialTax: provincialCents,
    takeHome: provincialCents === null ? null : gross - otherDeductions - provincialCents,
    steps: [
      { id: 'gross', cents: gross },
      { id: 'enhanced-cpp-deduction', cents: enhanced.round() },
      { id: 'annual-taxable-income', cents: regularIncome.plus(bonusIncome).round() },
      { id: 'annual-federal-tax-on-regular-pay', cents: regular.federal.round() },
      ...(quebec ? [] : [{ id: 'annual-provincial-tax-on-regular-pay', cents: regular.provincial.round() }]),
    ],
  };
}
