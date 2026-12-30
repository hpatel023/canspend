import { notFound } from 'next/navigation';
import { MESSAGES, isLocale } from '../../lib/i18n.ts';
import { PRODUCT_NAME } from '../../lib/product.ts';

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = MESSAGES[locale];
  const other = locale === 'en' ? { href: '/fr', lang: 'fr-CA', label: 'Français' } : { href: '/en', lang: 'en-CA', label: 'English' };

  return (
    <>
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <header>
        <span className="name">{PRODUCT_NAME}</span>
        {/* A plain link, so the page reloads with the right language set on <html>. */}
        <a href={other.href} lang={other.lang} hrefLang={other.lang}>
          {other.label}
        </a>
      </header>
      <main id="main">
        <h1>{t.title}</h1>
        <p className="intro">{t.intro}</p>
        <p className="status">{t.status}</p>
        <h2>{t.questionsTitle}</h2>
        <ul>
          {t.questions.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ul>
      </main>
      <footer>
        <p>{t.independent}</p>
      </footer>
    </>
  );
}
