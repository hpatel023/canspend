'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useRef } from 'react';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { PRODUCT_NAME } from '../lib/product.ts';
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
      <nav ref={tabs} className="tabs" aria-label={t.nav.label}>
        <ul>
          {TABS.map((tab) => {
            const href = `/${locale}/${tab}`;
            return (
              <li key={tab}>
                <Link href={href} aria-current={path === href ? 'page' : undefined}>{t.nav[tab]}</Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <main id="main">
        <Undo />
        {children}
      </main>
    </StoreProvider>
  );
}

/** Switches language on the same page. A plain link, so the page reloads with the right language set on <html>. */
export function LanguageLink({ locale }: { locale: Locale }) {
  const path = usePathname();
  const to = locale === 'en' ? 'fr' : 'en';
  return (
    <a href={path.replace(/^\/(en|fr)/, `/${to}`)} lang={`${to}-CA`} hrefLang={`${to}-CA`}>
      {to === 'fr' ? 'Français' : 'English'}
    </a>
  );
}
export function Header({ locale }: { locale: Locale }) {
  return (
    <header>
      <Link className="name" href={`/${locale}`}>{PRODUCT_NAME}</Link>
      <LanguageLink locale={locale} />
    </header>
  );
}
