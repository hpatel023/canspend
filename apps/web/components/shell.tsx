'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
  return (
    <a href={BASE + path.replace(/^\/(en|fr)/, `/${to}`)} lang={`${to}-CA`} hrefLang={`${to}-CA`}>
      {to === 'fr' ? 'Français' : 'English'}
    </a>
  );
}
const PAGES = ['programs', 'ages', 'how'] as const;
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
    </header>
  );
}
