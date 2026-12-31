import type { TaxYear } from '@charles/data-schema';
import { Table } from '@charles/tax-engine';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Art, type ArtName, Faces, hueAt } from '../../components/art.tsx';
import { Icon } from '../../components/icon.tsx';
import { Samples } from '../../components/samples.tsx';
import { TryPay } from '../../components/try-pay.tsx';
import { Welcome } from '../../components/welcome.tsx';
import { STAGES, stageName } from '../../lib/ages.ts';
import { EVENTS } from '../../lib/events.ts';
import { longDate, money } from '../../lib/format.ts';
import { MESSAGES } from '../../lib/i18n.ts';
import { samplePreview } from '../../lib/preview.ts';
import { readData, shownPrograms } from '../../lib/programs.ts';
import { localeOf } from '../../lib/titled.ts';
import { payCurve, samplePay } from '../../lib/try-pay.ts';

const LINKS = ['pay', 'start', 'budget', 'plans'] as const;
const STEP_ART: readonly ArtName[] = ['ask', 'benefits', 'tax'];
const STEP_HUE = ['violet', 'sun', 'sky'] as const;
const FACT_ICONS = ['search', 'map', 'shield', 'heart'] as const;

export default async function Home(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  const h = t.home;
  const today = new Date().toISOString().slice(0, 10);
  const year = Number(today.slice(0, 4));
  const [programs, federal, ontario, sample] = await Promise.all([shownPrograms(), readData(`tax/${String(year)}/ca.json`), readData(`tax/${String(year)}/on.json`), samplePreview(locale, today)]);
  const first = samplePay(5_500_000, year, new Table(federal as TaxYear), new Table(ontario as TaxYear));
  const curve = payCurve(year, new Table(federal as TaxYear), new Table(ontario as TaxYear));
  const count = (where: string): number => programs.filter((p) => p.jurisdiction === where).length;
  const checked = longDate(programs.map((p) => p.verifiedOn ?? '').sort().at(-1) ?? today, locale);
  const $ = (cents: number): string => money(cents, locale, true);
  /** A picture of the sample household's plan. Every figure in it comes from the same engine as a visitor's own plan. */
  const shot = (body: ReactNode): ReactNode => (sample ? (
    <figure className="shot">
      <figcaption><Faces looks={['sam', 'alex']} /> {sample.names} <span className="chip">{h.sampleTag}</span></figcaption>
      {body}
    </figure>
  ) : null);
  const shots: ReactNode[] = sample ? [
    <TryPay key="pay" locale={locale} first={first} curve={curve} />,
    shot(
      <ol className="claims">
        {sample.claims.map((c, i) => (
          <li key={c.id}>
            <p><strong>{c.name}</strong> <span className="amt num">{c.amount}</span></p>
            {i === 0 && c.step ? <p className="hint"><b>{h.firstStep}:</b> {c.step}</p> : null}
          </li>
        ))}
      </ol>,
    ),
    shot(
      <>
        <p className="line"><span>{h.comesIn}</span> <strong className="num">{$(sample.incomeCents)}</strong></p>
        <ul className="bars">
          {sample.costs.map((c) => <li key={c.name}><span>{c.name}</span> <span className="num">{$(c.cents)}</span><i style={{ width: `${String(Math.min(100, Math.round((c.cents / Math.max(1, sample.incomeCents)) * 100)))}%` }} /></li>)}
        </ul>
        <p className="line total"><span>{h.leftEach}</span> <strong className="num">{$(sample.leftCents)}</strong></p>
      </>,
    ),
    shot(
      <>
        {sample.goal ? (
          <div className="goal">
            <p className="line"><strong>{sample.goal.name}</strong> <span className="num">{h.eachMonth($(sample.goal.monthlyCents))}</span></p>
            <progress aria-label={sample.goal.name} max={sample.goal.targetCents} value={sample.goal.savedCents} />
            <p className="hint num">{h.goalSaved($(sample.goal.savedCents), $(sample.goal.targetCents))}</p>
          </div>
        ) : null}
        {sample.rarely ? (
          <div className="flag">
            <p className="line"><strong>{sample.rarely.name}</strong> <span className="num">{h.eachMonth($(sample.rarely.cents))}</span></p>
            <p className="hint">{h.rarely}</p>
          </div>
        ) : null}
      </>,
    ),
  ] : [<TryPay key="pay" locale={locale} first={first} curve={curve} />];
  return (
    <main id="main" className="home">
      <div className="hero">
        <div className="pitch">
          <Welcome locale={locale} />
          <p className="eyebrow">{h.eyebrow}</p>
          <h1>{h.hero[0]} <em>{h.hero[1]}</em></h1>
          <p className="intro">{t.intro}</p>
          <p className="actions"><Link className="button" href={`/${locale}/start`}>{t.start}</Link> <a className="button second" href="#samples">{t.samples.see}</a></p>
          <ul className="assure">{h.assure.map((line) => <li key={line}><Icon name="check" />{line}</li>)}</ul>
        </div>
        {sample ? (
          <div className="collage">
          <span className="blob one" aria-hidden="true" /><span className="blob two" aria-hidden="true" />
          <Art name="benefits" />
          <figure className="preview">
            <figcaption><Faces looks={['sam', 'alex', 'kid', 'kid2']} /> <strong>{sample.names}</strong> <span>{h.sampleNote}</span> <span className="chip">{h.sampleTag}</span></figcaption>
            {sample.missingCents > 0 ? (
              <div className="headline">
                <p>{h.mayMiss}</p>
                <p className="huge"><small>{t.overview.upTo}</small> <span className="num">{$(sample.missingCents)}</span> <small>{h.aYear}</small></p>
              </div>
            ) : null}
            <ul className="got">
              {sample.claims.map((c) => <li key={c.id}><Icon name="check" /><span>{c.name}</span> <strong className="num">{c.amount}</strong></li>)}
            </ul>
            <dl className="pair">
              <div><dt>{h.comesIn}</dt><dd className="num">{$(sample.incomeCents)}</dd></div>
              <div><dt>{h.leftEach}</dt><dd className="num">{$(sample.leftCents)}</dd></div>
            </dl>
            <p className="stamp"><Icon name="shield" />{h.checkedOn(checked)}</p>
          </figure>
          {sample.goal ? (
            <div className="float" aria-hidden="true">
              <span className="float-icon"><Icon name="plans" /></span>
              <p><strong>{sample.goal.name}</strong><span className="num">{h.goalSaved($(sample.goal.savedCents), $(sample.goal.targetCents))}</span></p>
              <i style={{ width: `${String(Math.min(100, Math.round((sample.goal.savedCents / Math.max(1, sample.goal.targetCents)) * 100)))}%` }} />
            </div>
          ) : null}
          </div>
        ) : null}
      </div>
      <dl className="facts">
        {h.facts(count('ca'), count('on') + count('qc'), checked).map(([value, label], i) => <div key={label} data-hue={hueAt(i)}><Icon name={FACT_ICONS[i] ?? 'check'} /><dt>{label}</dt><dd className="num">{value}</dd></div>)}
      </dl>
      <div className="features">
        <h2 className="topline">{t.questionsTitle}</h2>
        {t.questions.map((question, i) => (
          <section key={question} className="feature" data-hue={hueAt(i)}>
            <div className="say">
              <p className="nth" aria-hidden="true">{`0${String(i + 1)}`}</p>
              <h3>{question}</h3>
              <p>{t.answers[i]}</p>
              <p><Link className="go" href={`/${locale}/${LINKS[i] ?? 'start'}`}>{h.featureLinks[i]}<Icon name="arrow" /></Link></p>
            </div>
            <div className="show">{shots[i]}</div>
          </section>
        ))}
      </div>
      <section className="band warm">
        <h2>{h.eventsTitle}</h2>
        <p>{t.events.homeNote}</p>
        <ul className="picks">{EVENTS.slice(0, 8).map((x, i) => <li key={x.id} data-hue={hueAt(i)}><Link href={`/${locale}/events/${x.id}`}><Icon name={x.icon} />{t.events.list[x.id][0]}</Link></li>)}</ul>
        <p><Link className="go" href={`/${locale}/events`}>{t.events.all}<Icon name="arrow" /></Link></p>
      </section>
      <section>
        <h2>{h.stepsTitle}</h2>
        <ol className="how">{h.steps.map(([title, text], i) => <li key={title} data-hue={STEP_HUE[i] ?? 'sky'}><Art name={STEP_ART[i] ?? 'ask'} /><h3>{title}</h3><p>{text}</p></li>)}</ol>
      </section>
      <section id="samples" className="band">
        <h2>{t.samples.title}</h2>
        <p>{t.samples.note}</p>
        <Samples locale={locale} />
      </section>
      <section>
        <h2>{h.agesTitle}</h2>
        <p>{h.agesNote}</p>
        <ul className="stages">
          {STAGES.map((s, i) => {
            const [name, goal] = t.ages.stages[s.id];
            const [range, what] = stageName(name);
            return <li key={s.id} data-hue={hueAt(i)}><Link href={`/${locale}/ages#${s.id}`}><span className="range">{range}</span>{what ? <> <span className="what">{what}</span></> : null}</Link><p>{goal}</p></li>;
          })}
        </ul>
      </section>
      <section className="band proof">
        <Art name="trust" />
        <div>
          <h2>{h.trustTitle}</h2>
          <ul className="trust">
            {[...t.how.parts.slice(0, 3), ...t.privacy.parts.slice(0, 1)].map(([title, text], i) => <li key={title} data-hue={hueAt(i)}><Icon name={(['search', 'check', 'taxes', 'shield'] as const)[i] ?? 'check'} /><div><h3>{title}</h3><p>{text}</p></div></li>)}
          </ul>
          <p><Link className="go" href={`/${locale}/how`}>{h.trustMore}<Icon name="arrow" /></Link></p>
        </div>
      </section>
      <section className="asked">
        <h2>{h.faqTitle}</h2>
        <div className="faq">{h.faq.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </section>
      <section className="last">
        <h2>{h.lastTitle}</h2>
        <p>{h.lastNote}</p>
        <Link className="button" href={`/${locale}/start`}>{h.last}</Link>
        <Art name="family" />
      </section>
      <p className="note">{t.status}</p>
    </main>
  );
}
