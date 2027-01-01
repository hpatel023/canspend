import type { KeyDate, TaxYear } from '@charles/data-schema';
import { Table } from '@charles/tax-engine';
import Link from 'next/link';
import { type Coming, ComingDates } from '../../components/coming-dates.tsx';
import { Icon } from '../../components/icon.tsx';
import { Samples } from '../../components/samples.tsx';
import { TryPay } from '../../components/try-pay.tsx';
import { Welcome } from '../../components/welcome.tsx';
import { YearPick } from '../../components/year-pick.tsx';
import { STAGES, stageName } from '../../lib/ages.ts';
import { EVENTS } from '../../lib/events.ts';
import { longDate, money, percent } from '../../lib/format.ts';
import { MESSAGES } from '../../lib/i18n.ts';
import { listData, readData, shownPrograms } from '../../lib/programs.ts';
import { HELD_TAX } from '../../lib/tax-held.ts';
import { localeOf } from '../../lib/titled.ts';
import { payCurve, samplePay } from '../../lib/try-pay.ts';

const LINKS = ['pay', 'start', 'budget', 'plans'] as const;
/** The payroll figures a visitor is most likely to look for, in the order they read. */
const PAYROLL = ['ympe', 'cpp-exemption', 'cpp-base-rate', 'cpp-first-rate', 'yampe', 'cpp-second-rate', 'ei-max', 'ei-rate'] as const;
const TYPES = ['benefit', 'grant', 'deduction', 'non-refundable-credit', 'refundable-credit', 'rebate', 'registered-plan', 'loan'] as const;

export default async function Home(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  const h = t.home;
  const b = h.board;
  const today = new Date().toISOString().slice(0, 10);
  const year = Number(today.slice(0, 4));
  const taxFiles = await listData('tax');
  // The two latest years with both tables, so the year that is about to start can be seen beside this one.
  const years = [...new Set(taxFiles.flatMap((f) => { const y = /^(\d{4})\/ca\.json$/.exec(f)?.[1]; return y && taxFiles.includes(`${y}/on.json`) && Number(y) <= year + 1 ? [Number(y)] : []; }))].sort((x, y) => x - y).slice(-2);
  const [programs, datesData, ...tables] = await Promise.all([shownPrograms(), readData('dates.json'), ...years.flatMap((y) => [readData(`tax/${String(y)}/ca.json`), readData(`tax/${String(y)}/on.json`)])]);
  const byYear = years.map((y, i) => ({ year: y, federal: tables[i * 2] as TaxYear, ontario: tables[i * 2 + 1] as TaxYear }));
  const { federal, ontario } = byYear.find((x) => x.year === year) ?? byYear.at(-1) ?? { federal: tables[0] as TaxYear, ontario: tables[1] as TaxYear };
  const first = samplePay(5_500_000, year, new Table(federal), new Table(ontario));
  const curve = payCurve(year, new Table(federal), new Table(ontario));
  const count = (where: string): number => programs.filter((p) => p.jurisdiction === where).length;
  const checked = longDate(programs.map((p) => p.verifiedOn ?? '').sort().at(-1) ?? today, locale);
  const $ = (cents: number): string => money(cents, locale, true);
  /** Every figure below is read from the same files the calculations use. Nothing is typed into this page. */
  const shown = (value: TaxYear['credits'][number]['value']): string => ('cents' in value ? $(value.cents) : 'rate' in value ? percent(value.rate, locale) : 'count' in value ? String(value.count) : longDate(value.date, locale));
  const brackets = (table: TaxYear, basic: string, caption: string) => {
    const amount = table.credits.find((c) => c.id === basic);
    return (
      <table className="rates">
        <caption className="hidden">{caption}</caption>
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
  /** The newest check among the pages a set of tables was read from. */
  const lastChecked = (list: readonly TaxYear[]): string => longDate(list.flatMap((x) => x.sources.map((src) => src.checkedOn)).sort().at(-1) ?? today, locale);
  const board = (x: (typeof byYear)[number]) => (
    <>
      <div className="board">
        <div className="panel">
          <h3>{b.federal}</h3>
          {brackets(x.federal, 'basic-personal-max', `${b.federal}, ${String(x.year)}`)}
        </div>
        <div className="panel">
          <h3>{b.ontario}</h3>
          {brackets(x.ontario, 'basic-personal', `${b.ontario}, ${String(x.year)}`)}
        </div>
        <div className="panel">
          <h3>{b.payroll}</h3>
          <table className="rates">
            <caption className="hidden">{`${b.payroll}, ${String(x.year)}`}</caption>
            <thead><tr><th scope="col">{b.item}</th><th scope="col">{b.amount}</th></tr></thead>
            <tbody>{PAYROLL.flatMap((id) => x.federal.contributions.filter((c) => c.id === id)).map((c) => <tr key={c.id}><th scope="row">{c.label[locale]}</th><td className="num">{shown(c.value)}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
      <p className="hint">{b.source(lastChecked([x.federal, x.ontario]))}{x.federal.provisionalReason ? ` ${x.federal.provisionalReason[locale]}` : ''}</p>
    </>
  );
  // Confirmed dates that apply across Canada, and Ontario's, since this page shows Ontario's tax beside the federal one.
  const coming: Coming[] = (datesData as KeyDate[]).filter((d) => d.confirmed && (d.provinces === null || d.provinces.includes('on'))).map((d) => ({ id: d.id, name: d.name[locale], dates: d.dates }));
  const kinds = TYPES.map((type) => ({ type, n: programs.filter((p) => p.type === type).length })).filter((k) => k.n > 0);
  const most = Math.max(1, ...kinds.map((k) => k.n));
  // The latest year with tables for most of the country, so the comparison is ready before that year starts.
  const places = new Map<string, string[]>();
  for (const file of taxFiles) {
    const [, y, place] = /^(\d{4})\/([a-z]{2})\.json$/.exec(file) ?? [];
    if (y && place && place !== 'ca' && place !== 'qc' && !HELD_TAX.includes(place)) places.set(y, [...(places.get(y) ?? []), place]);
  }
  const [wideYear, widePlaces] = [...places].filter(([, list]) => list.length >= 3).sort(([x], [y]) => x.localeCompare(y)).at(-1) ?? ['', []];
  const acrossTables = await Promise.all(widePlaces.map(async (place) => (await readData(`tax/${wideYear}/${place}.json`)) as TaxYear));
  const across = acrossTables
    .flatMap((table) => (table.jurisdiction === 'ca' ? [] : [{ id: table.jurisdiction, name: t.provinces[table.jurisdiction], low: table.brackets[0]?.rate, high: table.brackets.at(-1)?.rate, basic: table.credits.find((c) => c.id === 'basic-personal') }]))
    .sort((x, y) => x.name.localeCompare(y.name, locale));
  return (
    <main id="main" className="home">
      <div className="hero">
        <div className="pitch">
          <Welcome locale={locale} />
          <h1>{h.hero[0]} {h.hero[1]}</h1>
          <p className="intro">{t.intro}</p>
          <p className="actions"><Link className="button" href={`/${locale}/start`}>{t.start}</Link> <a className="button second" href="#samples">{t.samples.see}</a></p>
          <p className="assure">{h.assure.join(' · ')}</p>
          <h2 className="small-head">{t.questionsTitle}</h2>
          <ul className="tasks">
            {h.featureLinks.map((name, i) => <li key={name}><Link href={`/${locale}/${LINKS[i] ?? 'start'}`}>{name}</Link><p>{t.answers[i]}</p></li>)}
          </ul>
          <dl className="glance">
            {h.facts(count('ca'), programs.length - count('ca'), checked).map(([value, label]) => <div key={label}><dt>{label}</dt><dd className="num">{value}</dd></div>)}
          </dl>
        </div>
        <TryPay locale={locale} first={first} curve={curve} />
      </div>
      <section className="band warm">
        <YearPick years={years} built={today} titles={years.map((y) => b.title(y))} label={b.year} note={b.note} panels={byYear.map((x) => board(x))} />
        <div className="board">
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
                <caption className="hidden">{b.provinces(wideYear)}</caption>
                <thead><tr><th scope="col">{b.place}</th><th scope="col">{b.lowest}</th><th scope="col">{b.highest}</th><th scope="col">{b.basic}</th></tr></thead>
                <tbody>
                  {across.map((row) => <tr key={row.id}><th scope="row">{row.name}</th><td className="num">{row.low ? percent(row.low, locale) : ''}</td><td className="num">{row.high ? percent(row.high, locale) : ''}</td><td>{row.basic ? <span className="num">{shown(row.basic.value)}</span> : b.asFederal}</td></tr>)}
                </tbody>
              </table>
              </div>
              <p className="hint">{b.provincesNote} {b.provincesSource(wideYear, lastChecked(acrossTables))}</p>
            </div>
          ) : null}
        </div>
      </section>
      <section className="pair">
        <div className="stack">
          <div>
            <h2>{h.eventsTitle}</h2>
            <p className="sub">{t.events.homeNote}</p>
            <ul className="links cols">{EVENTS.slice(0, 8).map((x) => <li key={x.id}><Link href={`/${locale}/events/${x.id}`}>{t.events.list[x.id][0]}</Link></li>)}</ul>
            <p className="onward"><Link href={`/${locale}/events`}>{t.events.all}</Link></p>
          </div>
          <div>
            <h2>{h.stepsTitle}</h2>
            <ol className="order">{h.steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
          </div>
          <div>
            <h2>{h.trustTitle}</h2>
            <dl className="defs">
              {[...t.how.parts.slice(0, 3), ...t.privacy.parts.slice(0, 1)].map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
            </dl>
            <p className="onward"><Link href={`/${locale}/how`}>{h.trustMore}</Link></p>
          </div>
        </div>
        <div className="stack">
          <div>
            <h2>{h.agesTitle}</h2>
            <p className="sub">{h.agesNote}</p>
            <ul className="ledger">
              {STAGES.map((s) => {
                const [name, goal] = t.ages.stages[s.id];
                const [range, what] = stageName(name);
                return <li key={s.id}><Link href={`/${locale}/ages#${s.id}`}><span className="range num">{range}</span>{what ? <> <span className="what">{what}</span></> : null}</Link><p>{goal}</p></li>;
              })}
            </ul>
          </div>
          <div id="samples">
            <h2>{t.samples.title}</h2>
            <p className="sub">{t.samples.note}</p>
            <Samples locale={locale} />
          </div>
          <div>
            <h2>{h.faqTitle}</h2>
            <div className="faq">{h.faq.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
          </div>
        </div>
      </section>
      <p className="note">{t.status}</p>
    </main>
  );
}
