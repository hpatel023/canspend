import type { TaxYear } from '@charles/data-schema';
import { Exact } from './exact.ts';

/** One jurisdiction's published numbers for one year. Asking for a number the file lacks is an error, never a guess. */
export class Table {
  readonly year: number;
  readonly jurisdiction: TaxYear['jurisdiction'];
  readonly provisional: boolean;
  readonly thresholds: readonly number[];
  readonly #rates: readonly Exact[];
  readonly #values: ReadonlyMap<string, TaxYear['credits'][number]['value']>;

  constructor(data: TaxYear) {
    this.year = data.year;
    this.jurisdiction = data.jurisdiction;
    this.provisional = data.status === 'provisional';
    this.thresholds = data.brackets.map((b) => b.fromCents);
    this.#rates = data.brackets.map((b) => Exact.rate(b.rate));
    this.#values = new Map([...data.credits, ...data.contributions, ...data.other].map((p) => [p.id, p.value]));
  }

  has(id: string): boolean {
    return this.#values.has(id);
  }
  cents(id: string): number {
    const value = this.#values.get(id);
    if (!value || !('cents' in value)) throw new Error(`No published amount "${id}" for ${String(this.year)}`);
    return value.cents;
  }
  rate(id: string): Exact {
    const value = this.#values.get(id);
    if (!value || !('rate' in value)) throw new Error(`No published rate "${id}" for ${String(this.year)}`);
    return Exact.rate(value.rate);
  }

  get lowestRate(): Exact {
    return this.#rates[0] ?? Exact.ZERO;
  }

  threshold(index: number): number {
    const cents = this.thresholds[index];
    if (cents === undefined) throw new Error(`No bracket ${String(index)} for ${String(this.year)}`);
    return cents;
  }

  /** Tax on income before credits. */
  bracketTax(income: number): number {
    let tax = Exact.ZERO;
    this.#rates.forEach((rate, i) => {
      const from = this.threshold(i);
      const to = Math.min(income, this.thresholds[i + 1] ?? income);
      if (to > from) tax = tax.plus(Exact.of(to - from).times(rate));
    });
    return tax.round();
  }

  /**
   * Payroll guide T4127 multiplies all income by the top rate that applies, then subtracts a constant (K or KP)
   * that the guide rounds to the dollar.
   */
  payrollBracket(income: Exact): { rate: Exact; constant: number } {
    let exact = Exact.ZERO;
    let rate = this.lowestRate;
    for (let i = 1; i < this.#rates.length; i++) {
      const next = this.#rates[i] ?? rate;
      const from = this.threshold(i);
      if (!income.isMoreThan(Exact.of(from))) break;
      exact = exact.plus(Exact.of(from).times(next.minus(rate)));
      rate = next;
    }
    return { rate, constant: exact.over(Exact.of(100)).round() * 100 };
  }
}

/** Cents multiplied by an exact rate, rounded to the cent, as one line of a form. */
export function part(cents: number, rate: Exact): number {
  return Exact.of(cents).times(rate).round();
}

export const orZero = (cents: number): number => Math.max(0, cents);

/** The basic personal amount shrinks across the fourth federal bracket. */
export function federalBasicAmount(federal: Table, netIncome: Exact): Exact {
  const low = Exact.of(federal.cents('basic-personal-min'));
  const extra = Exact.of(federal.cents('basic-personal-max')).minus(low);
  const from = Exact.of(federal.threshold(3));
  const width = Exact.of(federal.threshold(4)).minus(from);
  const used = netIncome.minus(from).orZero().over(width).times(extra);
  return low.plus(extra.minus(used).orZero());
}

/**
 * A year's provincial or territorial tax by the payroll formula of guide T4127 (option 1): the rates, the basic personal amount,
 * the credits for CPP and EI, and the one item that some provinces add. Ontario has its own, fuller calculation.
 * `claim` replaces the basic personal amount when a TD1 total is known. `contributions` is the CPP and EI that earns a credit.
 */
export function formulaTax(p: Table, federal: Table, income: Exact, claim: Exact | undefined, contributions: Exact): Exact {
  const where = p.jurisdiction;
  const bracket = p.payrollBracket(income);
  const basic = (): Exact => {
    // Yukon follows the federal amount.
    if (where === 'yt') return federalBasicAmount(federal, income);
    const full = Exact.of(p.cents('basic-personal'));
    if (!p.has('basic-personal-from')) return full;
    // Manitoba: the amount shrinks to nothing between two incomes.
    const from = Exact.of(p.cents('basic-personal-from'));
    const width = Exact.of(p.cents('basic-personal-until')).minus(from);
    return full.minus(income.minus(from).orZero().min(width).times(full).over(width));
  };
  const usual = (claim ?? basic()).plus(contributions).times(p.lowestRate);
  let credits = usual;
  // Yukon: its own credit on the Canada employment amount.
  if (where === 'yt') credits = credits.plus(income.min(Exact.of(federal.cents('employment'))).times(p.lowestRate));
  // Alberta: a supplemental credit on the part of the usual credits above a set amount.
  if (p.has('supplemental-from')) credits = credits.plus(usual.minus(Exact.of(p.cents('supplemental-from'))).orZero().times(p.rate('supplemental-rate')));
  const tax = income.times(bracket.rate).minus(Exact.of(bracket.constant)).minus(credits).orZero();
  // British Columbia: a reduction for low income that shrinks as income rises.
  if (!p.has('reduction-max')) return tax;
  const reduction = Exact.of(p.cents('reduction-max')).minus(income.minus(Exact.of(p.cents('reduction-from'))).orZero().times(p.rate('reduction-rate'))).orZero();
  return tax.minus(reduction.min(tax));
}

/** The Ontario health premium rises in five steps of taxable income. */
export function ontarioHealthPremium(ontario: Table, income: Exact): Exact {
  let premium = Exact.ZERO;
  for (const step of [1, 2, 3, 4, 5]) {
    const id = `health-${String(step)}`;
    const above = income.minus(Exact.of(ontario.cents(`${id}-from`))).orZero();
    if (above.n === 0n) break;
    premium = premium.plus(above.times(ontario.rate(`${id}-rate`))).min(Exact.of(ontario.cents(`${id}-max`)));
  }
  return premium;
}

export function ontarioSurtax(ontario: Table, tax: Exact): Exact {
  return ['surtax-1', 'surtax-2'].reduce(
    (sum, id) => sum.plus(tax.minus(Exact.of(ontario.cents(id))).orZero().times(ontario.rate(`${id}-rate`))),
    Exact.ZERO,
  );
}
