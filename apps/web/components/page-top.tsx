import Link from 'next/link';
import type { ReactNode } from 'react';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { type PageId, groupOf, titleOf } from '../lib/nav.ts';
import { Art, type ArtName } from './art.tsx';
import type { IconName } from './icon.tsx';

interface Props {
  locale: Locale;
  /** The page in the menu that this page is, or sits under. */
  page: PageId;
  title: string;
  /** Set on a page one level down, such as one program: the trail then links back to the list. */
  under?: boolean;
  intro?: ReactNode;
  icon?: IconName;
  children?: ReactNode;
}

/** The top of a public page: where it sits in the site, its name, and one line on what it is for. */
/** The drawing beside the title, chosen from the page's icon or its part of the menu. */
const ICON_ART: Partial<Record<IconName, ArtName>> = { pay: 'pay', benefits: 'benefits', budget: 'budget', bills: 'bills', plans: 'goals', taxes: 'tax', papers: 'tax', shield: 'trust', lock: 'trust', search: 'ask', help: 'ask', settings: 'home', overview: 'home', study: 'goals', star: 'goals', heart: 'home', baby: 'home', key: 'home', work: 'pay' };
const GROUP_ART = { find: 'benefits', plan: 'budget', learn: 'ask' } as const;

export function PageTop({ locale, page, title, under = false, intro, icon, children }: Props) {
  const t = MESSAGES[locale];
  const group = groupOf(page);
  return (
    <div className="top">
      <Art name={(icon ? ICON_ART[icon] : undefined) ?? (group ? GROUP_ART[group] : undefined) ?? 'ask'} />
      <nav aria-label={t.menu.trail}>
        <ol className="trail">
          <li><Link href={`/${locale}`}>{t.menu.home}</Link></li>
          {group ? <li>{t.menu.groups[group]}</li> : null}
          {under ? <li><Link href={`/${locale}/${page}`}>{titleOf(t, page)}</Link></li> : null}
        </ol>
      </nav>
      <h1>{title}</h1>
      {intro ? <p className="intro">{intro}</p> : null}
      {children}
    </div>
  );
}
