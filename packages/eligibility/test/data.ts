import { readFileSync, readdirSync } from 'node:fs';
import { Program, TaxYear } from '@charles/data-schema';
import { Table } from '@charles/tax-engine';
import type { Tables } from '../src/index.ts';

const DATA = new URL('../../../data/', import.meta.url);
const json = (path: string): unknown => JSON.parse(readFileSync(new URL(path, DATA), 'utf8'));
export const PROGRAMS = readdirSync(new URL('programs/', DATA), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json')).map((f) => Program.parse(json(`programs/${f}`)));
const load = (year: number, place: string): Table => new Table(TaxYear.parse(json(`tax/${String(year)}/${place}.json`)));
export const TABLES: Tables = Object.fromEntries([2025, 2026, 2027].map((y) => [y, { federal: load(y, 'ca'), ontario: load(y, 'on') }]));
export const TODAY = '2026-12-30';
