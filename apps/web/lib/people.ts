import type { Messages } from './i18n.ts';
import { type Saved, isCouple } from './saved.ts';

/** A name for each adult: what the user typed, or a neutral word. */
export function adultNames(s: Saved, t: Messages): string[] {
  const used = s.people.slice(0, isCouple(s) ? 2 : 1);
  return used.map((p, i) => p.name.trim() || (used.length === 1 ? t.common.you : i === 0 ? t.common.firstPerson : t.common.secondPerson));
}
export const kidName = (s: Saved, i: number, t: Messages): string => s.kids[i]?.name.trim() || `${t.common.child} ${String(i + 1)}`;

/** A copy of a record without one entry. */
export const without = <T,>(record: Readonly<Record<string, T>>, key: string): Record<string, T> => Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));

let made = 0;
/** An id for a new row. Only has to be unique on this device. */
export function newId(): string {
  made += 1;
  return `${Date.now().toString(36)}-${String(made)}`;
}
export const replace = <T>(list: readonly T[], index: number, change: Partial<T>): T[] => list.map((x, i) => (i === index ? { ...x, ...change } : x));
export const patch = <T extends { id: string }>(list: readonly T[], id: string, change: Partial<T>): T[] => list.map((x) => (x.id === id ? { ...x, ...change } : x));
