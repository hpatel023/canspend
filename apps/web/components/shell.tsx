'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { NAV, titleOf } from '../lib/nav.ts';
import { BASE } from '../lib/product.ts';
import { type Hue, hueAt } from './art.tsx';
import { ThemeToggle } from './display.tsx';
import { Icon, Logo } from './icon.tsx';
import { StoreProvider, useStore } from './store.tsx';
import { Tour } from './tour.tsx';

/** The first four are always in reach on a phone. The rest open under More. */
const TABS = ['overview', 'benefits', 'budget', 'taxes', 'pay', 'bills', 'plans', 'settings'] as const;
const FIRST = 4;
/** Each page keeps one colour, in the menu and at its top. */
const TAB_HUE: Record<(typeof TABS)[number], Hue> = { overview: 'sky', benefits: 'sun', budget: 'mint', taxes: 'sky', pay: 'sky', bills: 'coral', plans: 'violet', settings: 'sky' };

function Undo() {
  const { t, undoLabel, undo, dismiss, notKept } = useStore();
  return (
    <>
      {notKept ? <p role="alert" className="note warn">{t.common.notKept}</p> : null}
      <div role="status" className={undoLabel === null ? undefined : 'toast'}>
        {undoLabel === null ? null : (
          <>
            <span>{undoLabel}</span>
            <button type="button" onClick={undo}>{t.common.undo}</button>
            <button type="button" onClick={dismiss}>{t.common.close}</button>
          </>
        )}
      </div>
    </>
  );
}

/** Says that the people on screen are made up, and how to leave. */
function SampleNote() {
  const { t, locale, sample, leaveSample } = useStore();
  const router = useRouter();
  if (!sample) return null;
  return (
    <aside className="sample-note" aria-label={t.samples.banner}>
      <p><strong>{t.samples.banner}</strong> <span className="more-room">{t.samples.bannerNote}</span></p>
      <p className="actions">
        <Link className="button" href={`/${locale}/start`}>{t.samples.own}</Link>
        <button type="button" className="quiet" onClick={() => { leaveSample(); router.push(`/${locale}#samples`); }}>{t.samples.leave}</button>
      </p>
    </aside>
  );
}

export function Shell({ locale, children }: { locale: Locale; children: ReactNode }) {
  const t = MESSAGES[locale];
  const path = usePathname().replace(/\/$/, '');
  const [open, setOpen] = useState<string | null>(null);
  // Choosing a page closes the rest of the menu.
  const more = open === path;
  const link = (tab: (typeof TABS)[number], extra: boolean) => {
    const href = `/${locale}/${tab}`;
    return <li key={tab} className={extra ? 'extra' : undefined} data-hue={TAB_HUE[tab]}><Link href={href} aria-current={path === href ? 'page' : undefined}><Icon name={tab} />{t.nav[tab]}</Link></li>;
  };
  const underMore = TABS.slice(FIRST).some((tab) => path === `/${locale}/${tab}`);
  // The first questions fill the page: nothing else to press until there are results.
  const asking = path === `/${locale}/start`;
  return (
    <StoreProvider locale={locale}>
      <div className={asking ? 'app asking' : 'app'}>
        {asking ? null : (
          <nav className={more ? 'tabs open' : 'tabs'} aria-label={t.nav.label}>
            <p className="tabs-title" aria-hidden="true">{t.menu.groups.plan}</p>
            <ul>
              {TABS.slice(0, FIRST).map((tab) => link(tab, false))}
              <li className="more"><button type="button" aria-expanded={more} aria-current={underMore ? 'true' : undefined} onClick={() => { setOpen(more ? null : path); }}><Icon name="more" />{t.common.more}</button></li>
              {TABS.slice(FIRST).map((tab) => link(tab, true))}
            </ul>
            <p className="tabs-safe"><Icon name="lock" />{t.home.assure[1]}</p>
          </nav>
        )}
        <main id="main">
          {asking ? null : <SampleNote />}
          <Undo />
          {asking ? null : <Tour offer={path === `/${locale}/overview`} />}
          {children}
        </main>
      </div>
    </StoreProvider>
  );
}

/** Switches language on the same page. A plain link, so the page reloads with the right language set on <html>. */
export function LanguageLink({ locale }: { locale: Locale }) {
  const path = usePathname();
  const to = locale === 'en' ? 'fr' : 'en';
  const name = to === 'fr' ? 'Français' : 'English';
  return (
    <a href={BASE + path.replace(/^\/(en|fr)/, `/${to}`)} lang={`${to}-CA`} hrefLang={`${to}-CA`}>
      <span className="long">{name}</span><span className="short" aria-hidden="true">{to.toUpperCase()}</span>
    </a>
  );
}

/** The top of every page: three short menus on a computer, one sheet on a phone. They work without scripts; the script only closes them. */
export function Header({ locale }: { locale: Locale }) {
  const t = MESSAGES[locale];
  const m = t.menu;
  const path = usePathname().replace(/\/$/, '');
  const bar = useRef<HTMLElement>(null);
  const shut = (keep?: Element): void => {
    bar.current?.querySelectorAll('details[open]').forEach((d) => { if (d !== keep) d.removeAttribute('open'); });
  };
  useEffect(() => {
    const top = bar.current;
    const click = (e: MouseEvent): void => {
      // A press outside the bar, or on a link inside it, closes whatever is open.
      if (!(e.target instanceof Element) || !top?.contains(e.target) || e.target.closest('a')) top?.querySelectorAll('details[open]').forEach((d) => { d.removeAttribute('open'); });
    };
    const key = (e: KeyboardEvent): void => {
      const open = e.key === 'Escape' ? top?.querySelector('details[open]') : null;
      if (!open) return;
      open.removeAttribute('open');
      open.querySelector('summary')?.focus();
    };
    document.addEventListener('click', click);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('click', click); document.removeEventListener('keydown', key); };
  }, []);
  const at = (id: string): string => `/${locale}/${id}`;
  const start = (
    <div className="mega-start">
      <strong>{m.startTitle}</strong>
      <p>{m.startNote}</p>
      <Link className="button" href={at('start')}>{t.home.last}</Link>
    </div>
  );
  return (
    <header ref={bar}>
      <Link className="name" href={`/${locale}`}><Logo /></Link>
      <nav className="site" aria-label={t.home.menu}>
        {NAV.map((group) => (
          <details key={group.id} name="site" className={group.pages.some((p) => path === at(p.id)) ? 'here' : undefined} onToggle={(e) => { if (e.currentTarget.open) shut(e.currentTarget); }}>
            <summary>{m.groups[group.id]}</summary>
            <div className="mega">
              <ul>
                {group.pages.map((p, i) => (
                  <li key={p.id} data-hue={hueAt(i)}><Link href={at(p.id)} aria-current={path === at(p.id) ? 'page' : undefined}><Icon name={p.icon} /><strong>{titleOf(t, p.id)}</strong><span className="hint">{m.notes[p.id]}</span></Link></li>
                ))}
              </ul>
              {start}
            </div>
          </details>
        ))}
      </nav>
      <Link className="find" href={at('search')}><Icon name="search" /><span>{t.footer.search}</span></Link>
      <LanguageLink locale={locale} />
      <ThemeToggle locale={locale} />
      <Link className="button" href={at('overview')}>{t.home.plan}</Link>
      <details className="menu" onToggle={(e) => { if (e.currentTarget.open) shut(e.currentTarget); }}>
        <summary><Icon name="menu" /><span className="hidden">{t.home.menuOpen}</span></summary>
        <nav aria-label={t.home.menuAll}>
          {NAV.map((group) => (
            <div key={group.id}>
              <p className="menu-group">{m.groups[group.id]}</p>
              <ul>{group.pages.map((p, i) => <li key={p.id} data-hue={hueAt(i)}><Link href={at(p.id)} aria-current={path === at(p.id) ? 'page' : undefined}><Icon name={p.icon} />{titleOf(t, p.id)}</Link></li>)}</ul>
            </div>
          ))}
          <p className="menu-theme"><ThemeToggle locale={locale} text /></p>
          {start}
        </nav>
      </details>
    </header>
  );
}
