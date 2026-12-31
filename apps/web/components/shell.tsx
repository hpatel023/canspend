'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef } from 'react';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { BASE, PRODUCT_NAME } from '../lib/product.ts';
import { Icon, Mark } from './icon.tsx';
import { StoreProvider, useStore } from './store.tsx';

const TABS = ['overview', 'pay', 'benefits', 'budget', 'bills', 'plans', 'taxes', 'settings'] as const;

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
      <p><strong>{t.samples.banner}</strong> {t.samples.bannerNote}</p>
      <p className="actions">
        <Link className="button" href={`/${locale}/start`}>{t.samples.own}</Link>
        <button type="button" className="quiet" onClick={() => { leaveSample(); router.push(`/${locale}#samples`); }}>{t.samples.leave}</button>
      </p>
    </aside>
  );
}

export function Shell({ locale, children }: { locale: Locale; children: ReactNode }) {
  const t = MESSAGES[locale];
  const path = usePathname();
  const tabs = useRef<HTMLElement>(null);
  // On a phone the tabs scroll sideways, so bring the current one into view.
  useEffect(() => {
    const link = tabs.current?.querySelector<HTMLElement>('[aria-current]');
    if (link) tabs.current?.scrollTo({ left: link.offsetLeft - 48 });
  }, [path]);
  return (
    <StoreProvider locale={locale}>
      <div className="app">
        <nav ref={tabs} className="tabs" aria-label={t.nav.label}>
          <ul>
            {TABS.map((tab) => {
              const href = `/${locale}/${tab}`;
              return (
                <li key={tab}>
                  <Link href={href} aria-current={path.replace(/\/$/, '') === href ? 'page' : undefined}><Icon name={tab} />{t.nav[tab]}</Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <main id="main">
          <SampleNote />
          <Undo />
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

const PAGES = ['programs', 'ages', 'how'] as const;
const MENU = [...PAGES, 'ready', 'glossary', 'privacy'] as const;
export function Header({ locale }: { locale: Locale }) {
  const t = MESSAGES[locale];
  const path = usePathname().replace(/\/$/, '');
  return (
    <header>
      <Link className="name" href={`/${locale}`}><Mark />{PRODUCT_NAME}</Link>
      <nav className="site" aria-label={t.home.menu}>
        <ul>{PAGES.map((page) => <li key={page}><Link href={`/${locale}/${page}`} aria-current={path === `/${locale}/${page}` ? 'page' : undefined}>{t.footer[page]}</Link></li>)}</ul>
      </nav>
      <LanguageLink locale={locale} />
      <Link className="button" href={`/${locale}/overview`}>{t.home.plan}</Link>
      <details className="menu" key={path}>
        <summary><Icon name="menu" /><span className="hidden">{t.home.menuOpen}</span></summary>
        <nav aria-label={t.home.menu}><ul>{MENU.map((page) => <li key={page}><Link href={`/${locale}/${page}`} aria-current={path === `/${locale}/${page}` ? 'page' : undefined}>{t.footer[page]}</Link></li>)}</ul></nav>
      </details>
    </header>
  );
}
