import { SENSITIVE_TOPICS, TOPICS, type TopicId } from '@charles/eligibility';
import type { IconName } from '../components/icon.tsx';
import { type Person, type Saved, isCouple } from './saved.ts';

/** Topics by the part of life they belong to. The sensitive ones are apart, because they need a separate yes. */
export const LIFE = [
  { id: 'work', icon: 'work', topics: ['work', 'jobs', 'trades', 'business', 'fishing'] },
  { id: 'family', icon: 'baby', topics: ['baby', 'children', 'military'] },
  { id: 'school', icon: 'study', topics: ['studies', 'loans', 'arts'] },
  { id: 'home', icon: 'key', topics: ['home', 'renovation', 'moving', 'north', 'car', 'land'] },
  { id: 'savings', icon: 'plans', topics: ['saving', 'retirement', 'losses'] },
  { id: 'hard', icon: 'help', topics: ['jobloss', 'support', 'loss', 'mishap'] },
] as const satisfies readonly { id: string; icon: IconName; topics: readonly TopicId[] }[];
export type LifeId = (typeof LIFE)[number]['id'];
export const PRIVATE_TOPICS = (Object.keys(TOPICS) as TopicId[]).filter((id) => SENSITIVE_TOPICS.has(id));

export const SOURCES = ['job', 'self', 'other', 'none'] as const;
export type Source = (typeof SOURCES)[number];
/** Where a person's money comes from, read back from what they entered. */
export const sourcesOf = (p: Person): Source[] => {
  const found: Source[] = [...(p.pays.length > 0 ? ['job' as const] : []), ...(p.selfEmploymentCents > 0 ? ['self' as const] : []), ...(p.others.length > 0 ? ['other' as const] : [])];
  return found.length === 0 && p.incomeDone ? ['none'] : found;
};
/** The parts of life with a topic already ticked, or that the first answers point to. */
export const lifeOf = (p: Person): LifeId[] => LIFE.filter((g) => g.topics.some((t) => p.topics[t] === true)).map((g) => g.id);

export type ScreenId = 'place' | 'you' | 'couple' | 'partner' | 'kids' | 'sources' | 'amounts' | 'filed' | 'result' | 'basics' | 'life' | 'topics' | 'private' | 'health' | 'receives' | 'notice';
export interface Screen {
  key: string;
  id: ScreenId;
  /** You, your home, your money, your life. */
  chapter: 0 | 1 | 2 | 3;
  adult: number;
  group?: LifeId;
}

/** Every screen this household will see, in order. One idea on each. */
export function screensFor(saved: Saved, sources: readonly Source[][], life: readonly LifeId[][], receives: readonly number[]): Screen[] {
  const adults = isCouple(saved) ? [0, 1] : [0];
  const screen = (id: ScreenId, chapter: Screen['chapter'], adult = 0, group?: LifeId): Screen => ({ key: `${id}${String(adult)}${group ?? ''}`, id, chapter, adult, ...(group === undefined ? {} : { group }) });
  return [
    screen('place', 0), screen('you', 0),
    screen('couple', 1), ...(adults.length > 1 ? [screen('partner', 1, 1)] : []), screen('kids', 1),
    ...adults.flatMap((i) => [screen('sources', 2, i), ...(sources[i]?.some((s) => s !== 'none') ? [screen('amounts', 2, i)] : []), screen('filed', 2, i)]),
    screen('result', 2),
    ...adults.flatMap((i) => [
      screen('basics', 3, i), screen('life', 3, i), ...LIFE.filter((g) => life[i]?.includes(g.id)).map((g) => screen('topics', 3, i, g.id)),
      screen('private', 3, i), ...(saved.people[i]?.sensitive ? [screen('health', 3, i)] : []), ...((receives[i] ?? 0) > 0 ? [screen('receives', 3, i)] : []), screen('notice', 3, i),
    ]),
  ];
}
