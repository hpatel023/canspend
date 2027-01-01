import { parseCents } from '@charles/budget';
import type { Locale } from './i18n.ts';

const tag = (locale: Locale): string => `${locale}-CA`;
/** Whole dollars when there are no cents, or when `whole` asks for a rounded figure. Never shows a minus sign on zero. */
export function money(cents: number, locale: Locale, whole = false): string {
  const digits = whole || cents % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat(tag(locale), { style: 'currency', currency: 'CAD', currencyDisplay: 'narrowSymbol', signDisplay: 'negative', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(cents / 100);
}
export const longDate = (date: string, locale: Locale): string => new Intl.DateTimeFormat(tag(locale), { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
/** A short amount for the side of a chart, such as $50K. */
/** A rate such as 0.0505 as 5.05%. For display only: nothing is calculated from the result. */
export const percent = (rate: string, locale: Locale): string => new Intl.NumberFormat(tag(locale), { style: 'percent', maximumFractionDigits: 2 }).format(Number(rate));
export const shortMoney = (cents: number, locale: Locale): string => new Intl.NumberFormat(tag(locale), { style: 'currency', currency: 'CAD', currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: 1 }).format(cents / 100);
export const monthYear = (date: string, locale: Locale): string => new Intl.DateTimeFormat(tag(locale), { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
export const shortDate = (date: string, locale: Locale): string => new Intl.DateTimeFormat(tag(locale), { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

/** Names in alphabetical order for the page's language, whatever order the list was written in. */
export const byName = <K extends string>(names: Record<K, string>, locale: Locale): [K, string][] => (Object.entries(names) as [K, string][]).sort((a, b) => a[1].localeCompare(b[1], tag(locale)));

/** What someone typed, as cents. Null when it is not an amount. */
export const typedCents = (text: string): number | null => (text.trim() === '' ? 0 : parseCents(text));
export const centsText = (cents: number): string => (cents === 0 ? '' : cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));

/** "5.25" percent as the decimal string "0.0525", without floating point. Null when it is not between 0 and 1000. Payday loans go over 100. */
export function rateFromPercent(text: string): string | null {
  const match = /^(\d{1,3})(?:[.,](\d{1,4}))?$/.exec(text.trim());
  if (!match) return null;
  const digits = (match[1] ?? '').padStart(3, '0');
  return `${digits.slice(0, 1)}.${digits.slice(1)}${match[2] ?? ''}`;
}
/** The reverse, for showing a saved rate. Empty for zero. */
export function percentText(rate: string): string {
  const [whole = '0', part = ''] = rate.split('.');
  const digits = part.padEnd(2, '0');
  const rest = digits.slice(2).replace(/0+$/, '');
  const percent = Number(whole + digits.slice(0, 2));
  return percent === 0 && rest === '' ? '' : `${String(percent)}${rest === '' ? '' : `.${rest}`}`;
}

/** Gives the visitor a file made in the browser. Nothing is sent. */
export function save(name: string, type: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
