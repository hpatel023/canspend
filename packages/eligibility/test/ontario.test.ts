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
  const open = (province: Profile['province']): string[] => assessHousehold(PROGRAMS, situationOn(home(province), TODAY, TABLES)).filter((a) => a.program.jurisdiction === 'on' && a.outcome !== 'not-eligible' && a.outcome !== 'not-available').map((a) => a.program.id);
  it('never offers an Ontario program to someone in another province', () => {
    expect(open('bc')).toEqual([]);
    expect(open('on')).toContain('ontario-drug-benefit');
  });
});
