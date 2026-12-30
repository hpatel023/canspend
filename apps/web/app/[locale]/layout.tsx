import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { LOCALES, MESSAGES, isLocale } from '../../lib/i18n.ts';
import { PRODUCT_NAME } from '../../lib/product.ts';
import '../globals.css';

interface Props {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export const dynamicParams = false;
export const viewport: Viewport = { colorScheme: 'light dark' };

export function generateStaticParams(): { locale: string }[] {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { title: PRODUCT_NAME, description: MESSAGES[locale].description };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={`${locale}-CA`}>
      <body>{children}</body>
    </html>
  );
}
