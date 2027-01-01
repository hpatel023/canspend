import { type HouseholdResult, type Province, type Table, calculateYear } from '@charles/tax-engine';
import { typedCents } from './format.ts';

/** The most pay the calculator takes. The box, the slider and the chart all stop here. */
export const TRY_MOST = 25_000_000;
export type TryInput = { kind: 'empty' } | { kind: 'bad' } | { kind: 'amount'; cents: number };
/** What was typed in the pay box. Cents are rounded to whole dollars first, so the parts shown always add up to the pay. */
export function tryInput(text: string): TryInput {
  if (text.trim() === '') return { kind: 'empty' };
  const typed = typedCents(text);
  if (typed === null || typed < 0) return { kind: 'bad' };
  const cents = Math.round(typed / 100) * 100;
  return cents > TRY_MOST ? { kind: 'bad' } : { kind: 'amount', cents };
}

export interface Sample {
  year: number;
  gross: number;
  keep: number;
  federal: number;
  provincial: number;
  cpp: number;
}
/** Where the example person lives, and that place's table when it is not Ontario. */
export interface Place { id: Province; table: Table | null }
export const ONTARIO: Place = { id: 'on', table: null };

/** The yearly figures for the example on the home page: one job, age 30, no other income, credits or deductions. */
export function samplePay(cents: number, year: number, federal: Table, ontario: Table, place: Place = ONTARIO): Sample {
  const result: HouseholdResult = calculateYear({ residence: place.id, adults: [{ birthDate: `${String(year - 30)}-01-01`, jobs: [{ province: place.id, pay: cents }] }] }, federal, ontario, place.table);
  const [a] = result.adults;
  if (a?.provincialTax == null) throw new Error(`The example needs the tax table of ${place.id}`);
  // Tax credits paid as cash are left out here, because they depend on more than pay.
  return { year, gross: cents, federal: a.federalTax, provincial: a.provincialTax, cpp: a.cppAndEi, keep: cents - a.federalTax - a.provincialTax - a.cppAndEi };
}

/** Take-home pay at each step from nothing to the top of the chart, with the visitor's own pay added as a point. */
export function payCurve(year: number, federal: Table, ontario: Table, place: Place = ONTARIO, topCents = TRY_MOST, steps = 25): Sample[] {
  return Array.from({ length: steps + 1 }, (_, i) => samplePay(Math.round((topCents / steps) * i), year, federal, ontario, place));
}
