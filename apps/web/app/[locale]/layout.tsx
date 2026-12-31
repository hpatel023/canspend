import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { Mark } from '../../components/icon.tsx';
import { DisplaySettings } from '../../components/display.tsx';
import { Header } from '../../components/shell.tsx';
import { DISPLAY_SCRIPT } from '../../lib/display.ts';
import { NAV, titleOf } from '../../lib/nav.ts';
import { LOCALES, MESSAGES, isLocale } from '../../lib/i18n.ts';
import { BASE, PRODUCT_NAME } from '../../lib/product.ts';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '../globals.css';

interface Props {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export const dynamicParams = false;
export const viewport: Viewport = { colorScheme: 'light dark', themeColor: '#141c42' };

export function generateStaticParams(): { locale: string }[] {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { title: { default: PRODUCT_NAME, template: `%s | ${PRODUCT_NAME}` }, description: MESSAGES[locale].description, manifest: `${BASE}/${locale}/manifest.webmanifest`, icons: { icon: `${BASE}/icon.svg`, apple: `${BASE}/icon-180.png` },
    // Previews must not appear in search results. Remove for public program pages (Phase 11).
    robots: { index: false, follow: false } };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = MESSAGES[locale];
  return (
    // The script below sets the display choices on this element before React starts.
    <html lang={`${locale}-CA`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: DISPLAY_SCRIPT }} /></head>
      <body>
        <a className="skip" href="#main">{t.skip}</a>
        <Header locale={locale} />
        {children}
        <footer>
          <div className="foot">
            <div className="foot-brand">
              <p className="name"><Mark />{PRODUCT_NAME}</p>
              <p>{t.menu.tagline}</p>
              <p><Link className="button" href={`/${locale}/start`}>{t.home.last}</Link></p>
            </div>
            <nav aria-label={t.menu.footer}>
              {NAV.map((group) => (
                <div key={group.id}>
                  <h2>{t.menu.groups[group.id]}</h2>
                  <ul>{group.pages.map((p) => <li key={p.id}><Link href={`/${locale}/${p.id}`}>{titleOf(t, p.id)}</Link></li>)}</ul>
                </div>
              ))}
            </nav>
          </div>
          <DisplaySettings locale={locale} />
          <div className="foot-legal">
            <p><strong>{t.notAdvice}</strong></p>
            <p>{t.independent}</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
