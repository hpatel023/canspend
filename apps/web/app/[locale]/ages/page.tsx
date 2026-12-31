import Link from 'next/link';
import { STAGES } from '../../../lib/ages.ts';
import { publicAmount } from '../../../lib/describe.ts';
import { MESSAGES } from '../../../lib/i18n.ts';
import { shownPrograms } from '../../../lib/programs.ts';
import { localeOf, titled } from '../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.ages.title);

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  const shown = new Map((await shownPrograms()).map((p) => [p.id, p]));
  return (
    <main id="main">
      <h1>{t.ages.title}</h1>
      <p className="intro">{t.ages.intro}</p>
      <nav aria-label={t.ages.pick} className="actions">
        {STAGES.map((s) => <a key={s.id} className="button second" href={`#${s.id}`}>{t.ages.stages[s.id][0]}</a>)}
      </nav>
      {STAGES.map((s) => {
        const [name, goal, steps] = t.ages.stages[s.id];
        return (
          <section key={s.id} id={s.id} className="card">
            <h2>{name}</h2>
            <p>{goal}</p>
            <ul>{steps.map((step) => <li key={step}>{step}</li>)}</ul>
            <p className="actions">{s.tools.map((tool, i) => <Link key={tool} className={i === 0 ? 'button' : 'button second'} href={`/${locale}/${tool}`}>{t.ages.tools[tool]}</Link>)}</p>
            <details>
              <summary>{t.ages.programs}</summary>
              <ul className="rows">
                {s.programs.flatMap((id) => shown.get(id) ?? []).map((p) => (
                  <li key={p.id}>
                    <Link href={`/${locale}/programs/${p.id}`}>{p.name[locale]}</Link>{p.jurisdiction === 'ca' ? null : <span className="hint"> {t.provinces[p.jurisdiction]}</span>}
                    <br /><span className="hint">{publicAmount(p, locale, t)}</span>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        );
      })}
      <p className="hint">{t.ages.note}</p>
    </main>
  );
}
