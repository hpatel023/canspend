import { readFileSync } from 'node:fs';
import { TaxYear } from '@charles/data-schema';
import { Table } from '../src/index.ts';

const load = (year: number, place: string): Table =>
  new Table(TaxYear.parse(JSON.parse(readFileSync(new URL(`../../../data/tax/${String(year)}/${place}.json`, import.meta.url), 'utf8'))));

export const FEDERAL = { 2025: load(2025, 'ca'), 2026: load(2026, 'ca'), 2027: load(2027, 'ca') };
export const ONTARIO = { 2025: load(2025, 'on'), 2026: load(2026, 'on'), 2027: load(2027, 'on') };
export type Year = keyof typeof FEDERAL;
export const dollars = (amount: number): number => Math.round(amount * 100);
/** The provinces and territories worked out by the payroll formula, from the first year their numbers were recorded. */
export const PLACES = ['ab', 'bc', 'mb', 'nb', 'nl', 'ns', 'nt', 'nu', 'pe', 'sk', 'yt'] as const;
export const OTHERS = Object.fromEntries(PLACES.map((place) => [place, load(2027, place)])) as Record<(typeof PLACES)[number], Table>;
