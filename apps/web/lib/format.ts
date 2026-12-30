import { parseCents } from '@charles/budget';
import type { Locale } from './i18n.ts';

const tag = (locale: Locale): string => `${locale}-CA`;
/** Whole dollars when there are no cents, or when `whole` asks for a rounded figure. Never shows a minus sign on zero. */
export function money(cents: number, locale: Locale, whole = false): string {
  const digits = whole || cents % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat(tag(locale), { style: 'currency', currency: 'CAD', currencyDisplay: 'narrowSymbol', signDisplay: 'negative', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(cents / 100);
}
export const longDate = (date: string, locale: Locale): string => new Intl.DateTimeFormat(tag(locale), { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
export const shortDate = (date: string, locale: Locale): string => new Intl.DateTimeFormat(tag(locale), { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

/** What someone typed, as cents. Null when it is not an amount. */
export const typedCents = (text: string): number | null => (text.trim() === '' ? 0 : parseCents(text));
export const centsText = (cents: number): string => (cents === 0 ? '' : cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));

/** "5.25" percent as the decimal string "0.0525", without floating point. Null when it is not between 0 and 100. */
export function rateFromPercent(text: string): string | null {
  const match = /^(\d{1,2})(?:[.,](\d{1,4}))?$/.exec(text.trim());
  if (!match) return null;
  return `0.${(match[1] ?? '').padStart(2, '0')}${match[2] ?? ''}`;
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
