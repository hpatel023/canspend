import { describe, expect, it } from 'vitest';
import { type Answers, type Profile, assess, assessHousehold, situationOn } from '../src/index.ts';
import { PROGRAMS, TABLES, TODAY } from './data.ts';

/** Yearly dollars for a program, worked out from the answers given. */
const amount = (id: string, answers: Answers): number => {
  const program = PROGRAMS.find((p) => p.id === id);
  if (!program) throw new Error(id);
  const { value } = assess(program, answers, TODAY);
  if (value.kind !== 'exact') throw new Error(`${id}: ${JSON.stringify(value)}`);
  return value.cents / 100;
};
const dollars = (n: number): number => Math.round(n * 100);

describe('Ontario amounts against figures the government publishes', () => {
  const single: Answers = {
    'person.province': 'on', 'person.isResidentForTax': true, 'person.age': 40, 'person.hasOrHadPartner': false, 'person.isOrWasParentLivingWithChild': false, 'person.inPrison90DaysOrMore': false,
    'household.hasPartner': false, 'family.childrenUnder18': 0, 'family.childrenUnder19': 0, 'person.ageAtEndOfIncomeYear': 39, 'partner.ageAtEndOfIncomeYear': 0, 'family.adjustedNetIncome': 0,
    'household.rentPaidLastYear': 0, 'household.propertyTaxPaidLastYear': 0, 'household.publicCareHomeCostLastYear': 0, 'household.reserveEnergyCostLastYear': 0,
    'household.livedInStudentResidenceLastYear': false, 'person.livesInNorthernOntario': true,
  };
  const couple = { ...single, 'household.hasPartner': true, 'person.hasOrHadPartner': true };

  it('energy and property tax credit: the largest amounts are $1,307, or $1,488 for seniors', () => {
    const highTax = { 'household.propertyTaxPaidLastYear': dollars(20000) };
    expect(amount('ontario-energy-and-property-tax-credit', { ...single, ...highTax })).toBe(1307);
    expect(amount('ontario-energy-and-property-tax-credit', { ...single, ...highTax, 'person.ageAtEndOfIncomeYear': 64 })).toBe(1488);
  });
  it('energy and property tax credit: rent counts at 20%, and income over the limit takes 2%', () => {
    // CRA sheet, single: occupancy 12,000 x 20% = 2,400; energy 290; property 73 + 240 = 313; less 2% of 1,000.
    expect(amount('ontario-energy-and-property-tax-credit', { ...single, 'household.rentPaidLastYear': dollars(12000), 'family.adjustedNetIncome': dollars(30047) })).toBe(583);
  });
  it('energy and property tax credit: a year in residence counts as $25 of property tax only', () => {
    expect(amount('ontario-energy-and-property-tax-credit', { ...single, 'household.livedInStudentResidenceLastYear': true })).toBe(25);
  });
  it('Northern energy credit: $189 or $290 up to the limit, and nothing at the published end', () => {
    const rent = { 'household.rentPaidLastYear': dollars(9000) };
    const of = (a: Answers, income: number): number => amount('northern-ontario-energy-credit', { ...a, ...rent, 'family.adjustedNetIncome': dollars(income) });
    expect([of(single, 50833), of(couple, 65356)]).toEqual([189, 290]);
    expect([of(single, 69733), of(couple, 94356)]).toEqual([0, 0]);
  });
  it('sales tax credit: $378 for each person, less 4% over the limit for the family', () => {
    const of = (a: Answers, income: number): number => amount('ontario-sales-tax-credit', { ...a, 'family.adjustedNetIncome': dollars(income) });
    expect([of(single, 29047), of(single, 30047)]).toEqual([378, 338]);
    expect(of({ ...couple, 'family.childrenUnder19': 2 }, 37309)).toBe(1472);
    expect(of({ ...couple, 'partner.ageAtEndOfIncomeYear': 70 }, 37273)).toBe(756);
  });
  it('seniors care at home credit: the three examples on ontario.ca', () => {
    const of = (family: number, own: number, costs: number): number => amount('ontario-seniors-care-at-home-tax-credit', {
      ...single, 'person.ageAtEndOfIncomeYear': 74, 'family.adjustedNetIncome': dollars(family), 'person.netIncome': dollars(own), 'family.unreimbursedMedicalExpenses': dollars(costs),
    });
    expect([of(25000, 25000, 1250), of(35000, 35000, 4050), of(50000, 30000, 5400)]).toEqual([125, 750, 375]);
  });
  it('senior homeowners grant: $500 up to the income limit', () => {
    const own = { ...single, 'person.ageAtEndOfIncomeYear': 66, 'household.propertyTaxPaidLastYear': dollars(3000) };
    expect(amount('ontario-senior-homeowners-property-tax-grant', { ...own, 'family.adjustedNetIncome': dollars(35000) })).toBe(500);
    expect(amount('ontario-senior-homeowners-property-tax-grant', { ...own, 'family.adjustedNetIncome': dollars(45000) })).toBe(167);
  });
});

describe('provincial programs stay in their province', () => {
  const home = (province: Profile['province']): Profile => ({ province, relationship: 'single', adults: [{ birthDate: '1950-05-01', topics: {}, answers: {} }], children: [] });
  const open = (province: Profile['province'], from = 'on'): string[] => assessHousehold(PROGRAMS, situationOn(home(province), TODAY, TABLES)).filter((a) => a.program.jurisdiction === from && a.outcome !== 'not-eligible' && a.outcome !== 'not-available').map((a) => a.program.id);
  it('never offers an Ontario program to someone in another province', () => {
    expect(open('bc')).toEqual([]);
    expect(open('on')).toContain('ontario-drug-benefit');
  });
  it('never offers a Quebec program to someone in another province', () => {
    expect(open('on', 'qc')).toEqual([]);
    expect(open('qc', 'qc')).toContain('qpp-retirement-pension');
  });
});

describe('Ontario credits and rebates against figures the government publishes', () => {
  const on: Answers = { 'person.province': 'on', 'person.isResidentForTax': true, 'person.ontarioTaxBeforeThisCredit': dollars(100_000) };

  it('political credit: the most is $1,698.08, and each rate applies to its own part', () => {
    const of = (gift: number): number => amount('ontario-political-contribution-tax-credit', { ...on, 'person.ontarioPoliticalContributions': dollars(gift) });
    expect(of(400)).toBe(300);
    expect(of(509.42)).toBeCloseTo(382.07, 1);
    expect(of(3863.33)).toBeCloseTo(1698.08, 1);
    expect(of(9000)).toBe(1698.08);
  });
  it('fertility credit: the three examples on ontario.ca', () => {
    const of = (costs: number): number => amount('ontario-fertility-treatment-tax-credit', { ...on, 'family.fertilityCostsInCanada': dollars(costs) });
    expect([of(8000), of(24000), of(10000)]).toEqual([2000, 5000, 2500]);
  });
  it('flow-through share credit: the $50 and $150 examples on ontario.ca', () => {
    const of = (costs: number): number => amount('ontario-focused-flow-through-share-tax-credit', { ...on, 'person.ontarioFlowThroughExpenses': dollars(costs) });
    expect([of(1000), of(3000)]).toEqual([50, 150]);
  });
  it('age, spouse and pension amounts: full, reduced and ended where Ontario says', () => {
    const age = (income: number): number => amount('ontario-age-amount', { ...on, 'person.ageAtYearEnd': 70, 'person.netIncome': dollars(income) });
    expect([age(47_210), age(89_489)]).toEqual([320.27, 0.01]);
    const spouse = (income: number): number => amount('ontario-spouse-or-partner-amount', { ...on, 'person.supportedPartnerDuringYear': true, 'partner.netIncome': dollars(income) });
    expect([spouse(0), spouse(1103), spouse(12_131)]).toEqual([556.96, 556.96, 0.05]);
    expect(amount('ontario-pension-income-amount', { ...on, 'person.eligiblePensionIncome': dollars(9000) })).toBe(90.7);
  });
  it('donation credit: 5.05% of the first $200 and 11.16% of the rest', () => {
    expect(amount('ontario-charitable-donation-credit', { ...on, 'person.eligibleDonations': dollars(1200), 'person.netIncome': dollars(60_000) })).toBe(121.7);
  });
  it('new housing rebate: $24,000 from $400,000 up', () => {
    const of = (price: number): number => amount('ontario-new-housing-rebate', { ...on, 'household.boughtOrBuiltNewHome': true, 'household.newHomeIsPrimaryResidence': true, 'household.newHomePrice': dollars(price) });
    expect([of(300_000), of(400_000), of(900_000)]).toEqual([18_000, 24_000, 24_000]);
  });
});

describe('an Ontario credit is never worth more than the Ontario tax it can remove', () => {
  const person = (pay: number): Profile => ({
    province: 'on', relationship: 'single', children: [],
    adults: [{ birthDate: '1955-05-05', income: { income: { pension: dollars(pay) } }, answers: { 'person.eligiblePensionIncome': dollars(pay) } }],
  }) as unknown as Profile;
  const worth = (pay: number, id: string): number => {
    const found = assessHousehold(PROGRAMS, situationOn(person(pay), TODAY, TABLES)).find((a) => a.program.id === id);
    return found?.value.kind === 'exact' ? found.value.cents : -1;
  };
  it('is zero when the Ontario tax reduction already removes the tax, and full at a higher income', () => {
    expect(worth(18_000, 'ontario-pension-income-amount')).toBe(0);
    expect(worth(45_000, 'ontario-pension-income-amount')).toBe(9070);
    expect(worth(45_000, 'ontario-age-amount')).toBe(32_027);
  });
});

describe('Ontario programs with published income limits', () => {
  const eligible = (id: string, answers: Answers): unknown => {
    const program = PROGRAMS.find((p) => p.id === id);
    if (!program) throw new Error(id);
    return assess(program, { 'person.province': 'on', 'person.receivesOntarioWorksOrOdsp': false, ...answers }, TODAY).outcome;
  };
  it('Healthy Smiles: the limit is $29,065 for one child, $2,200 more for each other child', () => {
    const at = (children: number, income: number) => eligible('healthy-smiles-ontario', { 'family.childrenUnder18': children, 'family.adjustedNetIncome': dollars(income) });
    const [yes, no] = [at(1, 29065), at(1, 29066)];
    expect(yes).not.toBe(no);
    expect([at(2, 31265), at(3, 33465), at(10, 48865)]).toEqual([yes, yes, yes]);
    expect([at(0, 0), at(2, 31266), at(3, 33466), at(10, 48866)]).toEqual([no, no, no, no]);
  });
  it('seniors dental: $25,480 alone, $42,290 for a couple, from age 65 and without other coverage', () => {
    const at = (age: number, partner: boolean, income: number, insured = false) =>
      eligible('ontario-seniors-dental-care-program', { 'person.age': age, 'household.hasPartner': partner, 'family.adjustedNetIncome': dollars(income), 'person.hasAccessToPrivateDentalInsurance': insured });
    const [yes, no] = [at(65, false, 25480), at(65, false, 25481)];
    expect(yes).not.toBe(no);
    expect([at(65, true, 42290), at(65, true, 42291), at(64, false, 0), at(65, false, 0, true)]).toEqual([yes, no, no, no]);
  });
  it('adoption subsidy: family income up to $97,856, and a child under 21', () => {
    const at = (income: number, age = 9): unknown => eligible('ontario-adoption-subsidies', { 'child.age': age, 'child.adoptedFromOntarioSocietyCare': true, 'family.adjustedNetIncome': dollars(income) });
    expect(at(97_856)).not.toBe('not-eligible');
    expect([at(97_857), at(50_000, 21)]).toEqual(['not-eligible', 'not-eligible']);
  });
});

describe('Ontario business money by age', () => {
  const at = (id: string, age: number, more: Answers): unknown => {
    const program = PROGRAMS.find((p) => p.id === id);
    if (!program) throw new Error(id);
    return assess(program, { 'person.province': 'on', 'person.age': age, 'person.immigrationStatus': 'citizen', 'person.startingOrGrowingSmallBusiness': true, 'person.isHighSchoolStudent': false, 'person.studentStatus': 'none', ...more }, TODAY).outcome;
  };
  it('Summer Company is for students aged 15 to 29, in high school or later', () => {
    const pupil = { 'person.isHighSchoolStudent': true };
    expect([at('summer-company', 15, pupil), at('summer-company', 29, { 'person.studentStatus': 'full-time' })]).not.toContain('not-eligible');
    expect([at('summer-company', 14, pupil), at('summer-company', 30, { 'person.studentStatus': 'full-time' }), at('summer-company', 20, {})]).toEqual(['not-eligible', 'not-eligible', 'not-eligible']);
  });
  it('Starter Company Plus is for adults who are not in school', () => {
    expect(at('starter-company-plus', 18, {})).not.toBe('not-eligible');
    expect([at('starter-company-plus', 17, {}), at('starter-company-plus', 20, { 'person.studentStatus': 'full-time' }), at('starter-company-plus', 18, { 'person.isHighSchoolStudent': true })]).toEqual(['not-eligible', 'not-eligible', 'not-eligible']);
  });
});

describe('Ontario help after a work injury, and money for saving energy', () => {
  const at = (id: string, answers: Answers): unknown => {
    const program = PROGRAMS.find((p) => p.id === id);
    if (!program) throw new Error(id);
    return assess(program, { 'person.province': 'on', ...answers }, TODAY).outcome;
  };
  const hurt = { 'person.hurtOrSickFromWorkInOntario': true };
  it('pay for lost wages needs a work injury and lost pay, and WSIB must still accept the claim', () => {
    expect(at('wsib-loss-of-earnings', { ...hurt, 'person.lostPayFromWorkInjury': true })).toBe('needs-info');
    expect(at('wsib-loss-of-earnings', { ...hurt, 'person.lostPayFromWorkInjury': false })).toBe('not-eligible');
    expect(at('wsib-loss-of-earnings', { ...hurt, 'person.lostPayFromWorkInjury': true, 'person.province': 'qc' })).toBe('not-eligible');
    expect(at('wsib-loss-of-earnings', {})).toBe('needs-info');
  });
  it('health care needs no lost pay, and lasting harm is asked for separately', () => {
    expect(at('wsib-health-care-benefits', hurt)).toBe('needs-info');
    expect(at('wsib-non-economic-loss', { ...hurt, 'person.permanentHarmFromWorkInjury': false })).toBe('not-eligible');
    expect(at('wsib-survivor-benefits', { 'person.relativeDiedFromWorkInOntario': false })).toBe('not-eligible');
  });
  it('Peak Perks needs a smart thermostat on central air', () => {
    expect(at('peak-perks', { 'household.paysElectricityBill': true, 'household.hasSmartThermostatAndCentralAir': false })).toBe('not-eligible');
    expect(at('home-renovation-savings-program', { 'household.planningHomeEnergyUpgrade': false })).toBe('not-eligible');
  });
});
