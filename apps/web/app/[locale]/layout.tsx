import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { Mark } from '../../components/icon.tsx';
import { DisplaySettings } from '../../components/display.tsx';
import { Header } from '../../components/shell.tsx';
import { DISPLAY_SCRIPT } from '../../lib/display.ts';
import { LOCALES, MESSAGES, isLocale } from '../../lib/i18n.ts';
import { BASE, PRODUCT_NAME } from '../../lib/product.ts';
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
          <p className="name"><Mark />{PRODUCT_NAME}</p>
          <ul>
            {(['search', 'programs', 'events', 'ages', 'ready', 'glossary', 'how', 'privacy'] as const).map((page) => <li key={page}><Link href={`/${locale}/${page}`}>{t.footer[page]}</Link></li>)}
          </ul>
          <DisplaySettings locale={locale} />
          <p><strong>{t.notAdvice}</strong></p>
          <p>{t.independent}</p>
        </footer>
      </body>
    </html>
  );
}
