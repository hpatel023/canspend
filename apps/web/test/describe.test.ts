import { readFileSync, readdirSync } from 'node:fs';
import type { Program } from '@charles/data-schema';
import { describe, expect, test } from 'vitest';
import { amountNotes, brief, outline, publicAmount } from '../lib/describe.ts';
import { MESSAGES } from '../lib/i18n.ts';

const en = MESSAGES.en;
const fr = MESSAGES.fr;
// Every verified record, from every jurisdiction: the public pages show them all.
const data = new URL('../../../data/programs/', import.meta.url);
const programs = readdirSync(data).flatMap((place) => readdirSync(new URL(`${place}/`, data)).map((n) => JSON.parse(readFileSync(new URL(`${place}/${n}`, data), 'utf8')) as Program)).filter((p) => p.reviewStatus === 'verified');
const find = (id: string) => {
  const p = programs.find((x) => x.id === id);
  if (!p) throw new Error(`No program ${id}`);
  return p;
};

describe('the amount on a public program page', () => {
  test('a program paid for each child names the child it is for', () => {
    const ccb = find('canada-child-benefit');
    expect(publicAmount(ccb, 'en', en)).toBe('Up to $8,157 a year for each child under 6');
    // French numbers use narrow spaces that do not break.
    expect(publicAmount(ccb, 'fr', fr)).toMatch(/^Jusqu’à 8\s157\s\$ par année pour chaque enfant de moins de 6 ans$/);
    expect(amountNotes(ccb, 'en', en).join(' ')).toContain('It gets smaller');
  });
  test('a formula with a limit shows that limit, and a fixed amount is shown as it is', () => {
    expect(publicAmount(find('basic-personal-amount'), 'en', en)).toBe('Up to $2,303.28 a year');
    expect(publicAmount(find('ontario-basic-personal-amount'), 'en', en)).toBe('Up to $655.94 a year');
    expect(publicAmount(find('red-seal-completion-bonus'), 'en', en)).toBe('$5,000 once');
  });
  test('a tax credit that only lowers tax says it is not paid out', () => {
    expect(amountNotes(find('basic-personal-amount'), 'en', en)).toContain(en.programs.offTax);
    expect(amountNotes(find('canada-child-benefit'), 'en', en)).not.toContain(en.programs.offTax);
  });
  test('no verified program is left with only "It depends on your situation"', () => {
    const bare = programs.filter((p) => p.reviewStatus === 'verified' && publicAmount(p, 'en', en) === en.programs.depends && amountNotes(p, 'en', en).length === 0);
    expect(bare.map((p) => p.id)).toEqual([]);
  });
  test('the named programs from the audit each say what the amount depends on', () => {
    for (const id of ['canada-groceries-essentials-benefit', 'tuition-tax-credit', 'ontario-sales-tax-credit']) {
      const p = find(id);
      const words = [publicAmount(p, 'en', en), ...amountNotes(p, 'en', en)].join(' ');
      expect(words, id).toMatch(/\$|%/);
    }
  });
});

describe('the short list of rules', () => {
  test('a single "none of these" question reads as the question with the answer No', () => {
    const lines = brief(outline(find('canada-groceries-essentials-benefit').eligibility, 'en', en), en, 'en');
    expect(lines.some((l) => l.endsWith('? No'))).toBe(true);
    expect(lines.some((l) => /^None of these: .*\? Yes$/.test(l))).toBe(false);
    const french = brief(outline(find('canada-groceries-essentials-benefit').eligibility, 'fr', fr), fr, 'fr');
    expect(french.some((l) => l.endsWith('? Non'))).toBe(true);
  });
});
