import { grow, growth } from '@charles/budget';
import { type Table, calculateYear } from '@charles/tax-engine';
import type { Place } from './try-pay.ts';

/** Years over which the savings are taken out, in equal parts. */
export const DRAW_YEARS = 20;

export interface SavingInput {
  /** Pay this year, before tax. */
  payCents: number;
  /** What comes out of the person's pocket this year. */
  saveCents: number;
  years: number;
  /** Yearly growth after inflation, so every figure is in today's dollars. */
  growth: string;
  /** Taxable income in a year of retirement, before these savings. */
  laterCents: number;
}
export interface SavingChoice {
  /** Tax saved this year by the RRSP deduction. */
  savedNowCents: number;
  /** Tax on the RRSP money when it comes out, over all the years. */
  taxLaterCents: number;
  /** What each choice leaves to spend in retirement. */
  tfsaCents: number;
  /** The tax saved goes into a TFSA too. */
  rrspCents: number;
  /** The tax saved is spent now. */
  rrspSpentCents: number;
  /** Shares of the contribution and of the withdrawals, as decimal strings. */
  rateNow: string;
  rateLater: string;
}

const share = (part: number, whole: number): string => String(whole === 0 ? 0 : Math.round((part * 1000) / whole) / 1000);

/**
 * The same money in a TFSA or an RRSP. Tax comes from the full calculation for one person with no other credits,
 * on this year's rules for both dates: nobody knows the rules of later years.
 */
export function rrspOrTfsa(i: SavingInput, year: number, federal: Table, ontario: Table, place: Place): SavingChoice {
  if (i.years < 1 || i.years > 60) throw new RangeError('Choose 1 to 60 years');
  if (i.saveCents > i.payCents) throw new RangeError('The savings are more than the pay');
  const tax = (age: number, adult: object): number => {
    const [a] = calculateYear({ residence: place.id, adults: [{ birthDate: `${String(year - age)}-01-01`, ...adult }] }, federal, ontario, place.table).adults;
    if (a?.provincialTax == null) throw new Error(`The comparison needs the tax table of ${place.id}`);
    return a.federalTax + a.provincialTax;
  };
  const jobs = [{ province: place.id, pay: i.payCents }];
  const savedNowCents = Math.max(0, tax(40, { jobs }) - tax(40, { jobs, deductions: { rrsp: i.saveCents } }));
  const factor = growth(i.growth, 1, 1);
  const tfsaCents = grow(i.saveCents, factor, i.years);
  const yearly = Math.round(tfsaCents / DRAW_YEARS);
  const taxLaterCents = Math.max(0, tax(72, { income: { pension: i.laterCents, rrif: yearly } }) - tax(72, { income: { pension: i.laterCents } })) * DRAW_YEARS;
  const rrspSpentCents = tfsaCents - taxLaterCents;
  return {
    savedNowCents, taxLaterCents, tfsaCents, rrspSpentCents,
    rrspCents: rrspSpentCents + grow(savedNowCents, factor, i.years),
    rateNow: share(savedNowCents, i.saveCents), rateLater: share(taxLaterCents, tfsaCents),
  };
}
