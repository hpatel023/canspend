import type { TaxYear } from '@charles/data-schema';
import { Table } from '@charles/tax-engine';
import Link from 'next/link';
import { Icon } from '../../components/icon.tsx';
import { Samples } from '../../components/samples.tsx';
import { TryPay } from '../../components/try-pay.tsx';
import { Welcome } from '../../components/welcome.tsx';
import { STAGES } from '../../lib/ages.ts';
import { EVENTS } from '../../lib/events.ts';
import { longDate } from '../../lib/format.ts';
import { MESSAGES } from '../../lib/i18n.ts';
import { readData, shownPrograms } from '../../lib/programs.ts';
import { localeOf } from '../../lib/titled.ts';
import { samplePay } from '../../lib/try-pay.ts';

const ICONS = ['pay', 'benefits', 'budget', 'plans'] as const;

export default async function Home(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  const h = t.home;
  const year = new Date().getFullYear();
  const [programs, federal, ontario] = await Promise.all([shownPrograms(), readData(`tax/${String(year)}/ca.json`), readData(`tax/${String(year)}/on.json`)]);
  const first = samplePay(5_500_000, year, new Table(federal as TaxYear), new Table(ontario as TaxYear));
  const count = (where: string): number => programs.filter((p) => p.jurisdiction === where).length;
  const checked = programs.map((p) => p.verifiedOn ?? '').sort().at(-1) ?? '';
  return (
    <main id="main" className="home">
      <div className="hero">
        <div>
          <Welcome locale={locale} />
          <h1>{t.title}</h1>
          <p className="intro">{t.intro}</p>
          <p className="actions"><Link className="button" href={`/${locale}/start`}>{t.start}</Link> <a className="button second" href="#samples">{t.samples.see}</a></p>
          <p className="small">{t.startNote} {t.never}</p>
        </div>
        <TryPay locale={locale} first={first} />
      </div>
      <dl className="facts">
        {h.facts(count('ca'), count('on') + count('qc'), longDate(checked, locale)).map(([value, label]) => <div key={label}><dt>{label}</dt><dd className="num">{value}</dd></div>)}
      </dl>
      <section>
        <h2>{t.questionsTitle}</h2>
        <ul className="answers">
          {t.questions.map((question, i) => <li key={question}><Icon name={ICONS[i] ?? 'check'} /><h3>{question}</h3><p>{t.answers[i]}</p></li>)}
        </ul>
      </section>
      <section>
        <h2>{h.stepsTitle}</h2>
        <ol className="how">{h.steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
      </section>
      <section id="samples" className="panel">
        <h2>{t.samples.title}</h2>
        <p>{t.samples.note}</p>
        <Samples locale={locale} />
      </section>
      <section>
        <h2>{t.events.title}</h2>
        <p>{t.events.homeNote}</p>
        <ul className="picks">{EVENTS.map((x) => <li key={x.id}><Link href={`/${locale}/events/${x.id}`}><Icon name={x.icon} />{t.events.list[x.id][0]}</Link></li>)}</ul>
      </section>
      <section>
        <h2>{h.agesTitle}</h2>
        <p>{h.agesNote}</p>
        <ul className="stages">
          {STAGES.map((s) => {
            const [name, goal] = t.ages.stages[s.id];
            return <li key={s.id}><Link href={`/${locale}/ages#${s.id}`}>{name}</Link><p>{goal}</p></li>;
          })}
        </ul>
      </section>
      <section>
        <h2>{h.trustTitle}</h2>
        <ul className="trust">
          {[...t.how.parts.slice(0, 3), ...t.privacy.parts.slice(0, 1)].map(([title, text], i) => <li key={title}><Icon name={(['search', 'check', 'taxes', 'shield'] as const)[i] ?? 'check'} /><div><h3>{title}</h3><p>{text}</p></div></li>)}
        </ul>
        <p><Link href={`/${locale}/how`}>{h.trustMore}</Link></p>
      </section>
      <section className="asked">
        <h2>{h.faqTitle}</h2>
        <div className="faq">{h.faq.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </section>
      <section className="last">
        <h2>{h.lastTitle}</h2>
        <p>{h.lastNote}</p>
        <Link className="button" href={`/${locale}/start`}>{h.last}</Link>
      </section>
      <p className="note">{t.status}</p>
    </main>
  );
}
