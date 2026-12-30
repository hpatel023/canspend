import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { type Locale, MESSAGES, type Messages, isLocale } from './i18n.ts';

interface Props {
  params: Promise<{ locale: string }>;
}

/** The language of a page, or a 404 page for any other first path part. */
export async function localeOf({ params }: Props): Promise<Locale> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return locale;
}

/** A page title in the page's language. The layout adds the product name. */
export const titled = (title: (t: Messages) => string) => async (props: Props): Promise<Metadata> => ({ title: title(MESSAGES[await localeOf(props)]) });
