import Link from 'next/link';
import { MESSAGES } from '../../lib/i18n.ts';
import { localeOf } from '../../lib/titled.ts';

export default async function Home(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  return (
    <main id="main" className="home">
      <h1>{t.title}</h1>
      <p className="intro">{t.intro}</p>
      <p className="actions"><Link className="button" href={`/${locale}/start`}>{t.start}</Link> <Link className="button second" href={`/${locale}/ages`}>{t.footer.ages}</Link></p>
      <p className="hint">{t.startNote} {t.never}</p>
      <h2>{t.questionsTitle}</h2>
      <dl className="answers">
        {t.questions.map((question, i) => (
          <div key={question}><dt>{question}</dt><dd>{t.answers[i]}</dd></div>
        ))}
      </dl>
      <p className="note">{t.status}</p>
    </main>
  );
}
