import type { TopicId } from '@charles/eligibility';

/** The governments whose programs are in the list so far. */
export const GOVERNMENTS = ['ca', 'on', 'qc', 'bc'] as const;
export type Government = (typeof GOVERNMENTS)[number];

export interface Listed { id: string; name: string; also: string; type: string; from: Government; topics: TopicId[] }

/** Stops the build if a government's programs are published before the site can name it. */
export function governmentOf(jurisdiction: string): Government {
  const found = GOVERNMENTS.find((g) => g === jurisdiction);
  if (!found) throw new Error(`Add ${jurisdiction} to GOVERNMENTS`);
  return found;
}

/** The words of a text, without accents, capitals or punctuation. */
export const plainWords = (text: string): string[] => text.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/** True when every word wanted begins a word of the text, so "ei" does not find "their". */
export const startsWords = (words: readonly string[], text: string): boolean => { const all = plainWords(text); return words.every((w) => all.some((x) => x.startsWith(w))); };

/** Every word must match the name, agency, amount or person who claims. Matches in the name come first. */
export function findPrograms(programs: readonly Listed[], want: { text: string; from: Listed['from'] | 'all'; topic: TopicId | 'all' }): Listed[] {
  const words = plainWords(want.text);
  const has = (text: string): boolean => startsWords(words, text);
  const found = programs.filter((p) => (want.from === 'all' || p.from === want.from) && (want.topic === 'all' || p.topics.includes(want.topic)) && has(`${p.name} ${p.type} ${p.also}`));
  return words.length === 0 ? found : [...found.filter((p) => has(p.name)), ...found.filter((p) => !has(p.name))];
}
