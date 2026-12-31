import type { TopicId } from '@charles/eligibility';

/** The governments whose programs are in the list so far. */
export const GOVERNMENTS = ['ca', 'on', 'qc'] as const;
export type Government = (typeof GOVERNMENTS)[number];

export interface Listed { id: string; name: string; also: string; type: string; from: Government; topics: TopicId[] }

/** Stops the build if a government's programs are published before the site can name it. */
export function governmentOf(jurisdiction: string): Government {
  const found = GOVERNMENTS.find((g) => g === jurisdiction);
  if (!found) throw new Error(`Add ${jurisdiction} to GOVERNMENTS`);
  return found;
}

const plain = (text: string): string => text.normalize('NFD').replaceAll(/\p{M}/gu, '').replaceAll('’', "'").toLowerCase();

/** Every word must match the name, agency, amount or person who claims. Matches in the name come first. */
export function findPrograms(programs: readonly Listed[], want: { text: string; from: Listed['from'] | 'all'; topic: TopicId | 'all' }): Listed[] {
  const words = plain(want.text).split(/\s+/).filter(Boolean);
  const has = (text: string): boolean => { const all = plain(text); return words.every((w) => all.includes(w)); };
  const found = programs.filter((p) => (want.from === 'all' || p.from === want.from) && (want.topic === 'all' || p.topics.includes(want.topic)) && has(`${p.name} ${p.type} ${p.also}`));
  return words.length === 0 ? found : [...found.filter((p) => has(p.name)), ...found.filter((p) => !has(p.name))];
}
