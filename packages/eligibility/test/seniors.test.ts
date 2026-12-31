import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Answers, assessHousehold, calculate, situationOn } from '../src/index.ts';
import { PERSONAS } from './personas.ts';
import { PROGRAMS, TABLES, TODAY } from './data.ts';

const { tables } = JSON.parse(readFileSync(new URL('seniors-2027-q1.json', import.meta.url), 'utf8')) as { tables: Record<string, [number, number, number][]> };
const amount = (id: string, answers: Answers): number => {
  const a = PROGRAMS.find((p) => p.id === id)?.amount;
  if (a?.kind !== 'formula') throw new Error(`${id} has no formula`);
  const out = calculate(a.formula, answers);
  if ('missing' in out) throw new Error(out.missing.join());
  return out.cents;
};
const couple = { 'household.hasPartner': true, 'partner.receivesOldAgeSecurity': false, 'partner.receivesAllowance': false, 'partner.eligibleForAllowance': false };
const CASES: [string, string, string, Answers][] = [
  ['single', 'guaranteed-income-supplement', 'family', { ...couple, 'household.hasPartner': false }],
  ['partnerWithPension', 'guaranteed-income-supplement', 'family', { ...couple, 'partner.receivesOldAgeSecurity': true }],
  ['partnerWithoutPension', 'guaranteed-income-supplement', 'family', couple],
  ['partnerWithAllowance', 'guaranteed-income-supplement', 'family', { ...couple, 'partner.receivesAllowance': true }],
  ['allowance', 'allowance', 'family', {}],
  ['survivor', 'allowance-for-the-survivor', 'person', {}],
];

describe('the amounts for seniors match the official tables', () => {
  it.each(CASES)('%s: every income band, at both ends', (table, id, whose, answers) => {
    const rows = tables[table] ?? [];
    expect(rows.length).toBeGreaterThan(600);
    const wrong = rows.flatMap(([from, to, cents]) => [from, to].filter((income) => amount(id, { ...answers, [`${whose}.incomeForOasBenefits`]: income }) !== cents));
    expect(wrong).toEqual([]);
    const shown = PROGRAMS.find((p) => p.id === id)?.amount;
    if (table !== 'partnerWithPension' && table !== 'partnerWithAllowance') expect(shown).toMatchObject({ highestCents: rows[0]?.[2] });
  });
  it('a partner who can get the Allowance moves the supplement to the lower table', () => {
    const born = (age: number): string => `${String(2026 - age)}-01-01`;
    const base = PERSONAS[0]?.profile;
    if (!base) throw new Error('No persona');
    const known = { 'person.residency': 'all-year', 'person.immigrationStatus': 'citizen', 'person.alwaysLivedInCanada': true, 'person.workIncomeOnNotice': 0, 'person.oasOnNotice': 0 };
    const adults = [
      { birthDate: born(68), answers: { ...known, 'person.receivesOldAgeSecurity': true }, assessed: { '2025': { net: 1_200_000 } }, income: { jobs: [], income: {} } },
      { birthDate: born(62), answers: { ...known, 'person.receivesAllowance': false }, assessed: { '2025': { net: 0 } }, income: { jobs: [], income: {} } },
    ];
    const all = assessHousehold(PROGRAMS, situationOn({ ...base, province: 'on', relationship: 'married', adults, children: [] } as unknown as typeof base, TODAY, TABLES));
    const cents = (id: string, adult: number): unknown => all.filter((a) => a.program.id === id && a.subject.adult === adult && a.outcome === 'likely').map((a) => (a.value.kind === 'exact' ? a.value.cents : a.value));
    const at = (table: string): number | undefined => tables[table]?.find(([from, to]) => from <= 1_200_000 && to >= 1_200_000)?.[2];
    expect(cents('guaranteed-income-supplement', 0)).toEqual([at('partnerWithAllowance')]);
    expect(cents('allowance', 1)).toEqual([at('allowance')]);
  });
});
