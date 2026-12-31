import { type HouseholdResult, type Table, calculateYear } from '@charles/tax-engine';

export interface Sample {
  year: number;
  gross: number;
  keep: number;
  federal: number;
  provincial: number;
  cpp: number;
}
/** The yearly figures for the example on the home page: one job in Ontario, age 30, no other income, credits or deductions. */
export function samplePay(cents: number, year: number, federal: Table, ontario: Table): Sample {
  const result: HouseholdResult = calculateYear({ residence: 'on', adults: [{ birthDate: `${String(year - 30)}-01-01`, jobs: [{ province: 'on', pay: cents }] }] }, federal, ontario);
  const [a] = result.adults;
  if (a?.provincialTax == null) throw new Error('The example needs Ontario tax');
  // Tax credits paid as cash are left out here, because they depend on more than pay.
  return { year, gross: cents, federal: a.federalTax, provincial: a.provincialTax, cpp: a.cppAndEi, keep: cents - a.federalTax - a.provincialTax - a.cppAndEi };
}

/** Take-home pay at each step from nothing to the top of the chart, with the visitor's own pay added as a point. */
export function payCurve(year: number, federal: Table, ontario: Table, topCents = 15_000_000, steps = 30): Sample[] {
  return Array.from({ length: steps + 1 }, (_, i) => samplePay(Math.round((topCents / steps) * i), year, federal, ontario));
}
