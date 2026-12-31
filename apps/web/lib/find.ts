import type { TopicId } from '@charles/eligibility';

export interface Listed { id: string; name: string; also: string; type: string; from: 'ca' | 'on'; topics: TopicId[] }

const plain = (text: string): string => text.normalize('NFD').replaceAll(/\p{M}/gu, '').replaceAll('’', "'").toLowerCase();

/** Every word must match the name, agency, amount or person who claims. Matches in the name come first. */
export function findPrograms(programs: readonly Listed[], want: { text: string; from: Listed['from'] | 'all'; topic: TopicId | 'all' }): Listed[] {
  const words = plain(want.text).split(/\s+/).filter(Boolean);
  const has = (text: string): boolean => { const all = plain(text); return words.every((w) => all.includes(w)); };
  const found = programs.filter((p) => (want.from === 'all' || p.from === want.from) && (want.topic === 'all' || p.topics.includes(want.topic)) && has(`${p.name} ${p.type} ${p.also}`));
  return words.length === 0 ? found : [...found.filter((p) => has(p.name)), ...found.filter((p) => !has(p.name))];
}
