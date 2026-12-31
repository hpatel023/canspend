import { z } from 'zod';
import { Bilingual, Cents, Rate, Text } from './common.ts';

/** An answer the app can ask for, such as "person.age" or "family.netIncome". */
export const InputName = z.string().regex(/^(person|partner|couple|family|child|household)\.[a-z][A-Za-z0-9]*$/);

const RuleValue = z.union([z.boolean(), z.int(), Text, z.strictObject({ cents: Cents })]);

export type Rule =
  | { all: Rule[] }
  | { any: Rule[] }
  | { not: Rule }
  | { input: string; is: 'eq' | 'neq' | 'lt' | 'lte' | 'gt' | 'gte'; value: z.infer<typeof RuleValue> }
  | { input: string; is: 'in'; value: z.infer<typeof RuleValue>[] }
  | { discretionary: { en: string; fr: string } };

export const Rule: z.ZodType<Rule> = z.lazy(() =>
  z.union([
    z.strictObject({ all: z.array(Rule).min(1) }),
    z.strictObject({ any: z.array(Rule).min(1) }),
    z.strictObject({ not: Rule }),
    z.strictObject({ input: InputName, is: z.enum(['eq', 'neq', 'lt', 'lte', 'gt', 'gte']), value: RuleValue }),
    z.strictObject({ input: InputName, is: z.literal('in'), value: z.array(RuleValue).min(1) }),
    // A decision an official makes case by case. It always evaluates to "unknown".
    z.strictObject({ discretionary: Bilingual }),
  ]),
);

export type Formula =
  | { cents: number }
  | { input: string }
  | { add: Formula[] }
  | { subtract: [Formula, Formula] }
  | { min: Formula[] }
  | { max: Formula[] }
  | { times: Formula; rate: string }
  | { times: Formula; count: string }
  | { bands: Formula; size: number; each: number }
  | { if: Rule; then: Formula; else: Formula };

/** An amount in cents, described as data so that the steps can be shown to the user. */
export const Formula: z.ZodType<Formula> = z.lazy(() =>
  z.union([
    z.strictObject({ cents: Cents }),
    z.strictObject({ input: InputName }),
    z.strictObject({ add: z.array(Formula).min(2) }),
    z.strictObject({ subtract: z.tuple([Formula, Formula]) }),
    z.strictObject({ min: z.array(Formula).min(2) }),
    z.strictObject({ max: z.array(Formula).min(2) }),
    z.strictObject({ times: Formula, rate: Rate }),
    z.strictObject({ times: Formula, count: InputName }),
    // An amount for every full band, such as $1 for each full $24 of income.
    z.strictObject({ bands: Formula, size: Cents.positive(), each: Cents.positive() }),
    z.strictObject({ if: Rule, then: Formula, else: Formula }),
  ]),
);

/** Every input a rule or formula refers to, found by walking the validated tree. */
export function inputsUsed(node: unknown): Set<string> {
  const found = new Set<string>();
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) n.forEach(walk);
    else if (n !== null && typeof n === 'object') {
      for (const [key, value] of Object.entries(n)) {
        if ((key === 'input' || key === 'count') && typeof value === 'string') found.add(value);
        else walk(value);
      }
    }
  };
  walk(node);
  return found;
}
