import { describe, expect, it } from 'vitest';
import { type Adult, calculateYear, tuitionPlan } from '../src/index.ts';
import { FEDERAL, dollars } from './tables.ts';

const worker = (pay: number, birthDate = '1975-05-10'): Adult => ({ birthDate, ...(pay > 0 ? { jobs: [{ province: 'on', pay: dollars(pay) }] } : {}) });
const plan = (studentPay: number, tuition: number, parentPay: number) => tuitionPlan(worker(studentPay, '2005-05-10'), dollars(tuition), worker(parentPay), FEDERAL[2026]);

describe('tuition: send some now or keep it all', () => {
  it('a student with no income can send $5,000, worth 14% to a parent who owes tax', () => {
    expect(plan(0, 7000, 60_000)).toEqual({ usedCents: 0, sendCents: dollars(5000), sendSavesCents: dollars(700), keptAfterSendingCents: dollars(2000), keptCents: dollars(7000), keptSavesCents: dollars(980) });
  });
  it('a student who owes enough tax uses everything first', () => {
    expect(plan(45_000, 7000, 60_000)).toMatchObject({ usedCents: dollars(7000), sendCents: 0, keptCents: 0 });
  });
  it('a parent who owes no federal tax gains nothing', () => {
    expect(plan(0, 7000, 0)).toMatchObject({ sendCents: 0, sendSavesCents: 0, keptAfterSendingCents: dollars(7000) });
  });
  it('a student who earns $19,000 owes no federal tax, so uses none', () => {
    // 16,452 + 767.25 + 309.70 + 1,501 of credits is more than 18,845 of income.
    expect(plan(19_000, 7000, 60_000)).toMatchObject({ usedCents: 0, sendCents: dollars(5000) });
  });
  it('what the student used comes off the $5,000, and no fees are lost', () => {
    // 19,835 of income less 16,452 + 816.75 + 326 + 1,501 of credits.
    expect(plan(20_000, 7000, 60_000).usedCents).toBe(73_925);
    for (const pay of [19_500, 20_000, 21_000, 24_000]) {
      const p = plan(pay, 7000, 60_000);
      expect(p.usedCents).toBeGreaterThan(0);
      expect(p.sendCents).toBe(Math.max(0, dollars(5000) - p.usedCents));
      expect(p.usedCents + p.sendCents + p.keptAfterSendingCents).toBe(dollars(7000));
    }
  });
  it('agrees with the full return of a couple, where the engine moves the fees itself', () => {
    const [a, b] = [worker(60_000), worker(0, '2005-05-10')];
    const tax = (tuition: number): number => calculateYear({ residence: 'on', adults: [a, { ...b, tuition }] }, FEDERAL[2026], null).adults.reduce((n, x) => n + x.federalTax, 0);
    expect(tax(0) - tax(dollars(7000))).toBe(plan(0, 7000, 60_000).sendSavesCents);
  });
});
