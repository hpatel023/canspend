import { MESSAGES } from '../../../lib/i18n.ts';
import { localeOf, titled } from '../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.glossary.title);

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const t = MESSAGES[await localeOf(props)].glossary;
  return (
    <main id="main">
      <h1>{t.title}</h1>
      <h2>{t.noa}</h2>
      <p>{t.noaText}</p>
      <dl className="answers">{t.terms.map(([term, text]) => <div key={term}><dt>{term}</dt><dd>{text}</dd></div>)}</dl>
    </main>
  );
}
