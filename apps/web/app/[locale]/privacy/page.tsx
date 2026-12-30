import { MESSAGES } from '../../../lib/i18n.ts';
import { localeOf, titled } from '../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.privacy.title);

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const t = MESSAGES[await localeOf(props)].privacy;
  return (
    <main id="main">
      <h1>{t.title}</h1>
      {t.parts.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}
    </main>
  );
}
