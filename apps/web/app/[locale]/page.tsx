import type { KeyDate, TaxYear } from '@charles/data-schema';
import { Table } from '@charles/tax-engine';
import Link from 'next/link';
import { hueAt } from '../../components/art.tsx';
import { type Coming, ComingDates } from '../../components/coming-dates.tsx';
import { Icon } from '../../components/icon.tsx';
import { Samples } from '../../components/samples.tsx';
import { TryPay } from '../../components/try-pay.tsx';
import { Welcome } from '../../components/welcome.tsx';
import { STAGES, stageName } from '../../lib/ages.ts';
import { EVENTS } from '../../lib/events.ts';
import { longDate, money, percent } from '../../lib/format.ts';
import { MESSAGES } from '../../lib/i18n.ts';
import { listData, readData, shownPrograms } from '../../lib/programs.ts';
import { HELD_TAX } from '../../lib/tax-held.ts';
import { localeOf } from '../../lib/titled.ts';
import { payCurve, samplePay } from '../../lib/try-pay.ts';

const LINKS = ['pay', 'start', 'budget', 'plans'] as const;
const FACT_ICONS = ['search', 'map', 'shield', 'heart'] as const;
/** The payroll figures a visitor is most likely to look for, in the order they read. */
const PAYROLL = ['ympe', 'cpp-exemption', 'cpp-base-rate', 'cpp-first-rate', 'ei-max', 'ei-rate'] as const;
const TYPES = ['benefit', 'grant', 'deduction', 'non-refundable-credit', 'refundable-credit', 'rebate', 'registered-plan', 'loan'] as const;

export default async function Home(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  const h = t.home;
  const b = h.board;
  const today = new Date().toISOString().slice(0, 10);
  const year = Number(today.slice(0, 4));
  const [programs, federalData, ontarioData, datesData] = await Promise.all([shownPrograms(), readData(`tax/${String(year)}/ca.json`), readData(`tax/${String(year)}/on.json`), readData('dates.json')]);
  const federal = federalData as TaxYear;
  const ontario = ontarioData as TaxYear;
  const first = samplePay(5_500_000, year, new Table(federal), new Table(ontario));
  const curve = payCurve(year, new Table(federal), new Table(ontario));
  const count = (where: string): number => programs.filter((p) => p.jurisdiction === where).length;
  const checked = longDate(programs.map((p) => p.verifiedOn ?? '').sort().at(-1) ?? today, locale);
  const $ = (cents: number): string => money(cents, locale, true);
  /** Every figure below is read from the same files the calculations use. Nothing is typed into this page. */
  const shown = (value: TaxYear['credits'][number]['value']): string => ('cents' in value ? $(value.cents) : 'rate' in value ? percent(value.rate, locale) : 'count' in value ? String(value.count) : longDate(value.date, locale));
  const brackets = (table: TaxYear, basic: string) => {
    const amount = table.credits.find((c) => c.id === basic);
    return (
      <table className="rates">
        <thead><tr><th scope="col">{b.income}</th><th scope="col">{b.rate}</th></tr></thead>
        <tbody>
          {table.brackets.map((row, i) => {
            const next = table.brackets[i + 1];
            return <tr key={row.fromCents}><th scope="row">{next ? (i === 0 ? b.upTo($(next.fromCents)) : b.between($(row.fromCents), $(next.fromCents))) : b.over($(row.fromCents))}</th><td className="num">{percent(row.rate, locale)}</td></tr>;
          })}
        </tbody>
        {amount ? <tfoot><tr><th scope="row">{amount.label[locale]}</th><td className="num">{shown(amount.value)}</td></tr></tfoot> : null}
      </table>
    );
  };
  const payroll = PAYROLL.flatMap((id) => federal.contributions.filter((c) => c.id === id));
  // Dates that apply across Canada and that the agency has confirmed.
  const coming: Coming[] = (datesData as KeyDate[]).filter((d) => d.confirmed && d.provinces === null).map((d) => ({ id: d.id, name: d.name[locale], dates: d.dates }));
  const kinds = TYPES.map((type) => ({ type, n: programs.filter((p) => p.type === type).length })).filter((k) => k.n > 0);
  const most = Math.max(1, ...kinds.map((k) => k.n));
  const reason = federal.provisionalReason?.[locale];
  // The latest year with tables for most of the country, so the comparison is ready before that year starts.
  const places = new Map<string, string[]>();
  for (const file of await listData('tax')) {
    const [, y, place] = /^(\d{4})\/([a-z]{2})\.json$/.exec(file) ?? [];
    if (y && place && place !== 'ca' && place !== 'qc' && !HELD_TAX.includes(place)) places.set(y, [...(places.get(y) ?? []), place]);
  }
  const [wideYear, widePlaces] = [...places].filter(([, list]) => list.length >= 3).sort(([x], [y]) => x.localeCompare(y)).at(-1) ?? ['', []];
  const across = (await Promise.all(widePlaces.map(async (place) => (await readData(`tax/${wideYear}/${place}.json`)) as TaxYear)))
    .flatMap((table) => (table.jurisdiction === 'ca' ? [] : [{ id: table.jurisdiction, name: t.provinces[table.jurisdiction], low: table.brackets[0]?.rate, high: table.brackets.at(-1)?.rate, basic: table.credits.find((c) => c.id === 'basic-personal') }]))
    .sort((x, y) => x.name.localeCompare(y.name, locale));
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
        <TryPay locale={locale} first={first} curve={curve} />
      </div>
      <dl className="facts">
        {h.facts(count('ca'), programs.length - count('ca'), checked).map(([value, label], i) => <div key={label}><Icon name={FACT_ICONS[i] ?? 'check'} /><dt>{label}</dt><dd className="num">{value}</dd></div>)}
      </dl>
      <section className="band warm">
        <h2>{b.title(year)}</h2>
        <p>{b.note}</p>
        <div className="board">
          <div className="panel">
            <h3>{b.federal}</h3>
            {brackets(federal, 'basic-personal-max')}
          </div>
          <div className="panel">
            <h3>{b.ontario}</h3>
            {brackets(ontario, 'basic-personal')}
          </div>
          <div className="panel">
            <h3>{b.payroll}</h3>
            <table className="rates">
              <thead><tr><th scope="col">{b.item}</th><th scope="col">{b.amount}</th></tr></thead>
              <tbody>{payroll.map((c) => <tr key={c.id}><th scope="row">{c.label[locale]}</th><td className="num">{shown(c.value)}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="panel wide">
            <h3>{b.dates}</h3>
            <ComingDates locale={locale} items={coming} built={today} />
          </div>
          <div className="panel wide">
            <h3>{b.kinds}</h3>
            <ul className="bars">
              {kinds.map((k) => <li key={k.type}><span>{t.types[k.type]}</span> <span className="num">{k.n}</span><i style={{ width: `${String(Math.round((k.n / most) * 100))}%` }} /></li>)}
            </ul>
            <p className="more"><Link className="go" href={`/${locale}/programs`}>{b.allPrograms}<Icon name="arrow" /></Link></p>
          </div>
          {across.length > 0 ? (
            <div className="panel full">
              <h3>{b.provinces(wideYear)}</h3>
              <div className="scroll" role="region" aria-label={b.provinces(wideYear)} tabIndex={0}>
              <table className="rates">
                <thead><tr><th scope="col">{b.place}</th><th scope="col">{b.lowest}</th><th scope="col">{b.highest}</th><th scope="col">{b.basic}</th></tr></thead>
                <tbody>
                  {across.map((row) => <tr key={row.id}><th scope="row">{row.name}</th><td className="num">{row.low ? percent(row.low, locale) : ''}</td><td className="num">{row.high ? percent(row.high, locale) : ''}</td><td>{row.basic ? <span className="num">{shown(row.basic.value)}</span> : b.asFederal}</td></tr>)}
                </tbody>
              </table>
              </div>
              <p className="hint">{b.provincesNote}</p>
            </div>
          ) : null}
        </div>
        <p className="hint">{b.source(checked)}{reason ? ` ${reason}` : ''}</p>
      </section>
      <div className="features">
        <h2 className="topline">{t.questionsTitle}</h2>
        {t.questions.map((question, i) => (
          <section key={question} className="feature">
            <p className="nth" aria-hidden="true">{`0${String(i + 1)}`}</p>
            <h3>{question}</h3>
            <p>{t.answers[i]}</p>
            <p className="more"><Link className="go" href={`/${locale}/${LINKS[i] ?? 'start'}`}>{h.featureLinks[i]}<Icon name="arrow" /></Link></p>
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
        <ol className="how">{h.steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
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
      </section>
      <p className="note">{t.status}</p>
    </main>
  );
}
