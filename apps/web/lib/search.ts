import { plainWords, startsWords } from './find.ts';

export const KINDS = ['event', 'program', 'word', 'page'] as const;
export type Kind = (typeof KINDS)[number];
/** `more` holds words to look in that are not shown. */
export interface Found { kind: Kind; title: string; text: string; href: string; more: string }

/** Small words left out of short forms such as CCB and ACE. */
const SMALL = new Set(['of', 'the', 'for', 'and', 'a', 'to', 'de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'pour', 'et', 'en', 'au', 'aux']);
/** The first letters of a name, so that "CCB" or "RESP" finds it. */
export const shortForm = (name: string): string => plainWords(name).filter((w) => !SMALL.has(w)).map((w) => w.charAt(0)).join('');

/** Every word must start a word of the entry. `same` swaps an everyday word for the one the programs use. Matches in the title come first, then the order of the parts. */
export function search(all: readonly Found[], text: string, same: Record<string, string | undefined> = {}): Found[] {
  const words = plainWords(text).map((w) => same[w] ?? w);
  if (words.length === 0) return [];
  const score = (f: Found): number => (startsWords(words, `${f.title} ${shortForm(f.title)}`) ? 0 : startsWords(words, `${f.title} ${f.more}`) ? 1 : startsWords(words, `${f.title} ${f.more} ${f.text}`) ? 2 : 3);
  return all.map((f) => ({ f, s: score(f) })).filter(({ s }) => s < 3).sort((a, b) => a.s - b.s || KINDS.indexOf(a.f.kind) - KINDS.indexOf(b.f.kind)).map(({ f }) => f);
}
