'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { BASE, PRODUCT_NAME } from '../lib/product.ts';
import { Icon, Mark } from './icon.tsx';
import { StoreProvider, useStore } from './store.tsx';
import { Tour } from './tour.tsx';

/** The first four are always in reach on a phone. The rest open under More. */
const TABS = ['overview', 'benefits', 'budget', 'taxes', 'pay', 'bills', 'plans', 'settings'] as const;
const FIRST = 4;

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
    return <li key={tab} className={extra ? 'extra' : undefined}><Link href={href} aria-current={path === href ? 'page' : undefined}><Icon name={tab} />{t.nav[tab]}</Link></li>;
  };
  const underMore = TABS.slice(FIRST).some((tab) => path === `/${locale}/${tab}`);
  // The first questions fill the page: nothing else to press until there are results.
  const asking = path === `/${locale}/start`;
  return (
    <StoreProvider locale={locale}>
      <div className={asking ? 'app asking' : 'app'}>
        {asking ? null : (
          <nav className={more ? 'tabs open' : 'tabs'} aria-label={t.nav.label}>
            <ul>
              {TABS.slice(0, FIRST).map((tab) => link(tab, false))}
              <li className="more"><button type="button" aria-expanded={more} aria-current={underMore ? 'true' : undefined} onClick={() => { setOpen(more ? null : path); }}><Icon name="more" />{t.common.more}</button></li>
              {TABS.slice(FIRST).map((tab) => link(tab, true))}
            </ul>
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

const PAGES = ['programs', 'events', 'ages', 'how'] as const;
const MENU = ['search', ...PAGES, 'ready', 'glossary', 'privacy'] as const;
export function Header({ locale }: { locale: Locale }) {
  const t = MESSAGES[locale];
  const path = usePathname().replace(/\/$/, '');
  return (
    <header>
      <Link className="name" href={`/${locale}`}><Mark />{PRODUCT_NAME}</Link>
      <nav className="site" aria-label={t.home.menu}>
        <ul>{PAGES.map((page) => <li key={page}><Link href={`/${locale}/${page}`} aria-current={path === `/${locale}/${page}` ? 'page' : undefined}>{t.footer[page]}</Link></li>)}</ul>
      </nav>
      <Link className="find" href={`/${locale}/search`}><Icon name="search" /><span className="hidden">{t.footer.search}</span></Link>
      <LanguageLink locale={locale} />
      <Link className="button" href={`/${locale}/overview`}>{t.home.plan}</Link>
      <details className="menu" key={path}>
        <summary><Icon name="menu" /><span className="hidden">{t.home.menuOpen}</span></summary>
        <nav aria-label={t.home.menu}><ul>{MENU.map((page) => <li key={page}><Link href={`/${locale}/${page}`} aria-current={path === `/${locale}/${page}` ? 'page' : undefined}>{t.footer[page]}</Link></li>)}</ul></nav>
      </details>
    </header>
  );
}
