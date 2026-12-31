'use client';
import { useId, useState } from 'react';
import { project } from '@charles/budget';
import { centsText, money, typedCents } from '../lib/format.ts';
import { type Locale, MESSAGES, type Messages } from '../lib/i18n.ts';
import { PageTop } from './page-top.tsx';

/** For ages 11 to 18. Everything typed stays in this component: it is not saved, sent or shared with the rest of the site. */
export function Ready({ locale }: { locale: Locale }) {
  const t = MESSAGES[locale].ready;
  const [round, setRound] = useState(0);
  return (
    <main id="main">
      <PageTop locale={locale} page="ready" title={t.title} intro={t.intro} />
      <div className="actions">
        <button type="button" className="second" onClick={() => { setRound(round + 1); }}>{t.clear}</button>
        <button type="button" className="quiet" onClick={() => { window.print(); }}>{t.print}</button>
      </div>
      <div className="lessons">{t.lessons.map(([title, points]) => <section key={title}><h2>{title}</h2><ul>{points.map((p) => <li key={p}>{p}</li>)}</ul></section>)}</div>
      <Tools key={round} t={t} locale={locale} />
    </main>
  );
}

type T = Messages['ready'];
function Amount({ label, value, onChange }: { label: string; value: number; onChange: (cents: number) => void }) {
  const id = useId();
  const [text, setText] = useState(centsText(value));
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="money"><span aria-hidden="true">$</span><input id={id} inputMode="decimal" autoComplete="off" value={text} onChange={(e) => {
        setText(e.target.value);
        const cents = typedCents(e.target.value);
        if (cents !== null && cents >= 0) onChange(cents);
      }} /></span>
    </div>
  );
}
function Whole({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (n: number) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="short" inputMode="numeric" autoComplete="off" value={value === 0 ? '' : value} onChange={(e) => { onChange(Math.min(max, Number(e.target.value.replaceAll(/\D/g, '').slice(0, 3)))); }} />
    </div>
  );
}

function Tools({ t, locale }: { t: T; locale: Locale }) {
  const [save, setSave] = useState({ price: 0, have: 0, week: 0 });
  const [grow, setGrow] = useState({ week: 0, years: 10, rate: 4 });
  const last = grow.week > 0 && grow.years > 0 ? project({ nowCents: 0, monthlyCents: Math.round((grow.week * 52) / 12), years: grow.years, growthLow: String(grow.rate / 100), growthHigh: String(grow.rate / 100), inflation: '0' }).at(-1) : undefined;
  const [term, setTerm] = useState({ money: 0, bills: 0, weeks: 15 });
  const [done, setDone] = useState<string[]>([]);
  const left = save.price - save.have;
  return (
    <>
      <section className="card">
        <h2>{t.save}</h2>
        <Amount label={t.price} value={save.price} onChange={(price) => { setSave({ ...save, price }); }} />
        <Amount label={t.have} value={save.have} onChange={(have) => { setSave({ ...save, have }); }} />
        <Amount label={t.week} value={save.week} onChange={(week) => { setSave({ ...save, week }); }} />
        {save.price > 0 && (left <= 0 || save.week > 0) ? <p role="status" className="note">{t.weeks(left <= 0 ? 0 : Math.ceil(left / save.week))}</p> : null}
      </section>
      <section className="card">
        <h2>{t.grow}</h2>
        <p className="hint">{t.growNote}</p>
        <Amount label={t.growWeek} value={grow.week} onChange={(week) => { setGrow({ ...grow, week }); }} />
        <Whole label={t.growYears} value={grow.years} max={60} onChange={(years) => { setGrow({ ...grow, years }); }} />
        <Whole label={t.growRate} value={grow.rate} max={15} onChange={(rate) => { setGrow({ ...grow, rate }); }} />
        {last ? <p role="status" className="note">{t.growResult(money(last.lowCents, locale), money(last.paidInCents, locale))}</p> : null}
      </section>
      <section>
        <h2>{t.school}</h2>
        <p>{t.schoolNote}</p>
        <div className="cards">{[1, 2, 3].map((n) => <School key={n} n={n} t={t} locale={locale} />)}</div>
        <p className="hint">{t.loanNote}</p>
      </section>
      <section className="card">
        <h2>{t.weekly}</h2>
        <Amount label={t.arrives} value={term.money} onChange={(m) => { setTerm({ ...term, money: m }); }} />
        <Amount label={t.bills} value={term.bills} onChange={(bills) => { setTerm({ ...term, bills }); }} />
        <Whole label={t.termWeeks} value={term.weeks} max={60} onChange={(weeks) => { setTerm({ ...term, weeks }); }} />
        {term.money > 0 && term.weeks > 0 ? (
          <p role="status" className="note">{term.bills > term.money ? t.noMoney : <>{t.safe}: <strong>{money(Math.floor((term.money - term.bills) / term.weeks), locale)}</strong></>}</p>
        ) : null}
      </section>
      <section>
        <h2>{t.checklist}</h2>
        {t.checks.map((c) => (
          <label key={c} className="choice"><input type="checkbox" checked={done.includes(c)} onChange={(e) => { setDone(e.target.checked ? [...done, c] : done.filter((x) => x !== c)); }} /><span>{c}</span></label>
        ))}
      </section>
    </>
  );
}

const COSTS = ['tuition', 'housing', 'food', 'books', 'travel'] as const;
function School({ n, t, locale }: { n: number; t: T; locale: Locale }) {
  const [cost, setCost] = useState({ tuition: 0, housing: 0, food: 0, books: 0, travel: 0 });
  const [help, setHelp] = useState(0);
  const [years, setYears] = useState(4);
  const year = COSTS.reduce((sum, c) => sum + cost[c], 0);
  return (
    <fieldset className="card">
      <legend>{t.option(n)}</legend>
      {COSTS.map((c) => <Amount key={c} label={t[c]} value={cost[c]} onChange={(cents) => { setCost({ ...cost, [c]: cents }); }} />)}
      <Amount label={t.money} value={help} onChange={setHelp} />
      <Whole label={t.length} value={years} max={10} onChange={setYears} />
      <p role="status">{t.toPay}: <strong>{money(Math.max(0, year - help) * years, locale)}</strong></p>
    </fieldset>
  );
}
