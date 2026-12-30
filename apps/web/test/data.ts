import { readFileSync, readdirSync } from 'node:fs';
import type { Program, TaxYear } from '@charles/data-schema';
import type { Tables } from '@charles/eligibility';
import { Table } from '@charles/tax-engine';

const data = new URL('../../../data/', import.meta.url);
const read = (path: string): unknown => JSON.parse(readFileSync(new URL(path, data), 'utf8'));
/** The verified records and official tables, for tests. */
export const programs = readdirSync(new URL('programs/ca/', data)).map((n) => read(`programs/ca/${n}`) as Program).filter((p) => p.reviewStatus === 'verified');
export const tables: Tables = Object.fromEntries(['2025', '2026', '2027'].map((y) => [y, { federal: new Table(read(`tax/${y}/ca.json`) as TaxYear), ontario: new Table(read(`tax/${y}/on.json`) as TaxYear) }]));
