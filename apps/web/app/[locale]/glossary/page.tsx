import { PageTop } from '../../../components/page-top.tsx';
import { MESSAGES } from '../../../lib/i18n.ts';
import { localeOf, titled } from '../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.glossary.title);

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const all = MESSAGES[locale];
  const t = all.glossary;
  return (
    <main id="main">
      <PageTop locale={locale} page="glossary" title={t.title} intro={all.menu.notes.glossary} />
      <section className="callout">
        <h2>{t.noa}</h2>
        <p>{t.noaText}</p>
      </section>
      <dl className="terms">{t.terms.map(([term, text]) => <div key={term}><dt>{term}</dt><dd>{text}</dd></div>)}</dl>
    </main>
  );
}
