import { PageTop } from '../../../components/page-top.tsx';
import { MESSAGES } from '../../../lib/i18n.ts';
import { localeOf, titled } from '../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.privacy.title);

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  return (
    <main id="main">
      <PageTop locale={locale} page="privacy" title={t.privacy.title} intro={t.search.pages.privacy} />
      <ol className="points">{t.privacy.parts.map(([title, text]) => <li key={title}><h2>{title}</h2><p>{text}</p></li>)}</ol>
    </main>
  );
}
