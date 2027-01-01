import type { IconName } from '../components/icon.tsx';
import type { Messages } from './i18n.ts';

/** Every page a visitor can go to, in the three groups of the menu and the footer. */
export const NAV = [
  { id: 'find', pages: [{ id: 'search', icon: 'search' }, { id: 'programs', icon: 'benefits' }, { id: 'events', icon: 'heart' }, { id: 'ages', icon: 'sun' }] },
  { id: 'plan', pages: [{ id: 'overview', icon: 'overview' }, { id: 'benefits', icon: 'benefits' }, { id: 'budget', icon: 'budget' }, { id: 'taxes', icon: 'taxes' }, { id: 'pay', icon: 'pay' }, { id: 'bills', icon: 'bills' }, { id: 'plans', icon: 'plans' }, { id: 'settings', icon: 'settings' }] },
  { id: 'learn', pages: [{ id: 'how', icon: 'check' }, { id: 'changes', icon: 'star' }, { id: 'glossary', icon: 'papers' }, { id: 'ready', icon: 'study' }, { id: 'privacy', icon: 'shield' }] },
] as const satisfies readonly { id: string; pages: readonly { id: string; icon: IconName }[] }[];
export type GroupId = (typeof NAV)[number]['id'];
export type PageId = (typeof NAV)[number]['pages'][number]['id'];

/** The name a page goes by everywhere on the site. */
export const titleOf = (t: Messages, id: PageId): string => (id in t.nav ? t.nav[id as keyof Messages['nav']] : t.footer[id as keyof Messages['footer']]);
/** The group a page belongs to, for the trail at the top of a page. */
export const groupOf = (id: string): GroupId | undefined => NAV.find((g) => g.pages.some((p) => p.id === id))?.id;
