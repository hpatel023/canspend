import { describe, expect, test } from 'vitest';
import { payCheck, savingsCheck } from '../lib/limits.ts';
import { tables } from './data.ts';

const federal = tables['2026']?.federal;
if (!federal) throw new Error('No 2026 table');
const person = (pay: number, rrsp = 0, pension = 0, fhsa = 0) => ({ pays: [{ id: 'a', cents: pay * 100, every: 'yearly' as const, province: 'on' as const }], selfEmploymentCents: 0, others: [], rrspCents: rrsp * 100, retirementPlanCents: pension * 100, fhsaCents: fhsa * 100 });

describe('savings amounts are compared with the limits for the year', () => {
  test('amounts within the limits raise nothing', () => {
    expect(savingsCheck(person(80_000, 10_000, 4000, 8000), federal)).toMatchObject({ fhsa: 'ok', rrsp: 'ok', overIncome: false });
  });
  test('an FHSA over one year’s room needs room carried from last year', () => {
    expect(savingsCheck(person(80_000, 0, 0, 8001), federal)).toMatchObject({ fhsa: 'carry', fhsaYear: 800_000, fhsaMost: 1_600_000 });
    expect(savingsCheck(person(80_000, 0, 0, 16_000), federal)?.fhsa).toBe('carry');
  });
  test('an FHSA over two years’ room is more than the law allows in one year', () => {
    expect(savingsCheck(person(80_000, 0, 0, 16_001), federal)?.fhsa).toBe('over');
    expect(savingsCheck(person(80_000, 0, 0, 40_000), federal)?.fhsa).toBe('over');
  });
  test('RRSP and pension together over 18% of earned income are flagged', () => {
    expect(savingsCheck(person(50_000, 9000), federal)?.rrsp).toBe('ok');
    expect(savingsCheck(person(50_000, 9001), federal)?.rrsp).toBe('rate');
    expect(savingsCheck(person(50_000, 5000, 4001), federal)?.rrsp).toBe('rate');
  });
  test('RRSP and pension together over the year’s dollar limit are flagged', () => {
    expect(savingsCheck(person(240_000, 33_810), federal)).toMatchObject({ rrsp: 'ok', rrspLimit: 3_381_000 });
    expect(savingsCheck(person(240_000, 33_811), federal)?.rrsp).toBe('limit');
    expect(savingsCheck(person(240_000, 40_000, 40_000, 40_000), federal)).toMatchObject({ rrsp: 'limit', fhsa: 'over', overIncome: false });
  });
  test('deducting more than the income entered is flagged', () => {
    expect(savingsCheck(person(20_000, 15_000, 0, 8000), federal)?.overIncome).toBe(true);
    expect(savingsCheck(person(0), federal)?.overIncome).toBe(false);
  });
});

describe('a pay amount is shown as a yearly figure', () => {
  const job = (cents: number, every: 'biweekly' | 'yearly' | 'monthly') => ({ id: 'a', cents, every, province: 'on' as const });
  test('$40,000 every two weeks is $1,040,000 a year and is questioned', () => { expect(payCheck(job(4_000_000, 'biweekly'))).toEqual({ yearly: 104_000_000, unlikely: true }); });
  test('$40,000 a year is not questioned', () => { expect(payCheck(job(4_000_000, 'yearly'))).toEqual({ yearly: 4_000_000, unlikely: false }); });
  test('exactly $500,000 a year is not questioned, one dollar more is', () => {
    expect(payCheck(job(50_000_000, 'yearly')).unlikely).toBe(false);
    expect(payCheck(job(50_000_100, 'yearly')).unlikely).toBe(true);
  });
});
