import { summarize } from '@charles/budget';
import type { TaxYear } from '@charles/data-schema';
import { type Tables, assessHousehold, householdTotal, situationOn } from '@charles/eligibility';
import { Table } from '@charles/tax-engine';
import { amountText } from './describe.ts';
import { type Locale, MESSAGES } from './i18n.ts';
import { listData, readData, shownPrograms } from './programs.ts';
import { suggested } from './results.ts';
import { sampleHousehold } from './sample.ts';
import { toProfile } from './saved.ts';

export interface Preview {
  names: string;
  /** The most the sample household may be missing in a year, or zero. */
  missingCents: number;
  claims: { id: string; name: string; amount: string; step: string }[];
  costs: { name: string; cents: number }[];
  incomeCents: number;
  leftCents: number;
  goal: { name: string; savedCents: number; targetCents: number; monthlyCents: number } | null;
  rarely: { name: string; cents: number } | null;
}

/**
 * The sample family's plan, worked out by the same engine as a visitor's own, while the site is built.
 * The home page shows it, so every figure in its pictures is a real result for made-up people.
 */
export async function samplePreview(locale: Locale, today: string): Promise<Preview | null> {
  const t = MESSAGES[locale];
  const saved = sampleHousehold('family', locale, today);
  const profile = toProfile(saved);
  if (!profile) return null;
  const years = (await listData('tax')).filter((y) => /^\d{4}$/.test(y));
  const tables: Tables = Object.fromEntries(await Promise.all(years.map(async (y) => [y, {
    federal: new Table(await readData(`tax/${y}/ca.json`) as TaxYear), ontario: new Table(await readData(`tax/${y}/on.json`) as TaxYear),
  }] as const)));
  const situation = situationOn(profile, today, tables);
  const tax = situation.tax;
  if (!tax) return null;
  const all = assessHousehold(await shownPrograms(), situation);
  const budget = summarize(saved.items, saved.goals, 2, saved.split, today);
  const [goal] = saved.goals;
  const rarely = saved.subscriptions.find((s) => s.rarelyUsed);
  return {
    names: t.samples.people.family[0],
    missingCents: householdTotal(all).maxCents,
    claims: suggested(all, tax.choices, 2).slice(0, 3).map((a) => ({ id: a.program.id, name: a.program.name[locale], amount: amountText(a, locale, t), step: a.program.claim?.steps[0]?.[locale] ?? '' })),
    costs: saved.items.filter((i) => i.kind === 'expense').sort((a, b) => b.cents - a.cents).slice(0, 4).map((i) => ({ name: i.name, cents: i.cents })),
    incomeCents: budget.incomeCents,
    leftCents: budget.leftCents,
    goal: goal ? { name: goal.name, savedCents: goal.savedCents, targetCents: goal.targetCents, monthlyCents: goal.monthlyCents ?? 0 } : null,
    rarely: rarely ? { name: rarely.name, cents: rarely.cents } : null,
  };
}
