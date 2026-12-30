'use client';
import { summarize } from '@charles/budget';
import { householdQuestions, householdTotal, yearAhead } from '@charles/eligibility';
import Link from 'next/link';
import { useMemo } from 'react';
import { type CalendarEvent, calendarFile, datesFor } from '../lib/calendar.ts';
import { longDate, money, save } from '../lib/format.ts';
import { LINKS } from '../lib/links.ts';
import { adultNames } from '../lib/people.ts';
import { kept } from '../lib/results.ts';
import { isCouple } from '../lib/saved.ts';
import { NextQuestion } from './questions.tsx';
import { useResults, useStore } from './store.tsx';
import { Cents, Gate, Out } from './ui.tsx';

export function Overview() {
  const { t } = useStore();
  return (
    <>
      <h1>{t.overview.title}</h1>
      <Gate><Answers /></Gate>
    </>
  );
}

function Answers() {
  const { t, locale, saved, today, facts } = useStore();
  const results = useResults();
  const o = t.overview;
  const ahead = useMemo(() => (facts && results ? yearAhead(facts.programs, results.profile, today, facts.tables) : []), [facts, results, today]);
  if (!results || !facts) return null;
  const { all, situation } = results;
  const tax = situation.tax ? kept(situation.tax, null) : null;
  const total = householdTotal(all);
  const adults = isCouple(saved) ? 2 : 1;
  const budget = summarize(saved.items, saved.goals, adults, saved.split, today);
  const noAmount = total.leftOut.filter((l) => l.because === 'no-amount').length;
  const [question] = householdQuestions(all);
  const names = adultNames(saved, t);
  const unfiled = saved.people.slice(0, adults).some((p) => p.answers['person.filedLatestReturn'] === false);
  const has = (test: (a: (typeof all)[number]) => boolean): Set<string> => new Set(all.filter(test).map((a) => a.program.id));
  const official = datesFor(facts.dates, {
    province: saved.province,
    selfEmployed: saved.people.slice(0, adults).some((p) => p.selfEmploymentCents > 0),
    receiving: has((a) => a.receiving), likely: has((a) => a.outcome === 'likely'),
  }, today, locale);
  const nameOf = (id: string): string => facts.programs.find((p) => p.id === id)?.name[locale] ?? id;

  const changes = ahead.map((c): CalendarEvent => {
    const adult = /:a(\d)/.exec(c.key)?.[1];
    const to = c.to === 'not-available' ? 'not-eligible' : c.to;
    return { id: `${c.key.replaceAll(':', '-')}-${c.date}`, date: c.date, title: `${nameOf(c.id)}${adult !== undefined && names.length > 1 ? ` (${names[Number(adult)] ?? ''})` : ''}`, note: o.change[to] };
  });
  const events = [...official, ...changes].sort((a, b) => a.date.localeCompare(b.date));
  const row = (e: CalendarEvent) => (
    <li key={e.id}>
      <strong>{longDate(e.date, locale)}</strong><br />{e.title}
      {e.note ? <><br /><span className="hint">{e.note}</span></> : null}
      {e.url ? <><br /><Out href={e.url}>{o.dateSource}</Out></> : null}
    </li>
  );

  return (
    <>
      {unfiled ? (
        <section className="card claim">
          <h2>{o.fileFirst}</h2>
          <p>{o.fileWhy}</p>
          <p><Out href={LINKS.clinics[locale]}>{o.fileLink}</Out></p>
        </section>
      ) : null}
      <div className="four">
        <section className="card">
          <h2>{o.keep}</h2>
          {tax ? (
            <>
              <p className="big"><Cents value={Math.round(tax.keep / 12)} whole /> <small>{t.common.month}</small></p>
              <p className="hint">{o.keepNote(money(tax.gross, locale, true))}</p>
              {tax.complete ? null : <p className="note">{o.noProvince}</p>}
            </>
          ) : null}
          <Link className="button" href={`/${locale}/pay`}>{o.seePay}</Link>
        </section>
        <section className={total.counted.length > 0 ? 'card claim' : 'card'}>
          <h2>{o.missing}</h2>
          {total.counted.length > 0 ? (
            <>
              {total.maxCents > 0 ? <><p className="big">{total.minCents === total.maxCents ? null : <small>{o.upTo} </small>}<Cents value={total.maxCents} whole /></p>
              <p className="hint">{o.inYear}</p></> : null}
            </>
          ) : <p>{o.missingNone}</p>}
          {total.onceMaxCents > 0 ? <p>{o.once(money(total.onceMaxCents, locale, true))}</p> : null}
          {noAmount > 0 ? <p className="hint">{o.leftOut(noAmount)}</p> : null}
          <Link className="button" href={`/${locale}/benefits`}>{o.seeBenefits}</Link>
        </section>
        <section className="card">
          <h2>{o.go}</h2>
          {saved.items.length === 0 ? <p>{o.noBudget}</p> : (
            <>
              <p className="big"><Cents value={Math.abs(budget.leftCents)} whole /></p>
              <p className="hint">{budget.leftCents < 0 ? o.over : o.left}</p>
            </>
          )}
          <Link className="button" href={`/${locale}/budget`}>{o.seeBudget}</Link>
        </section>
        <section className="card">
          <h2>{o.ahead}</h2>
          <p>{saved.goals.length === 0 ? o.noGoals : o.goals(saved.goals.length)}</p>
          <Link className="button" href={`/${locale}/plans`}>{o.seePlans}</Link>
        </section>
      </div>
      {question ? <section className="card"><h2>{o.nextQuestion}</h2><NextQuestion /></section> : null}
      <section>
        <h2>{o.coming}</h2>
        {events.length === 0 ? <p>{o.comingNone}</p> : (
          <>
            <ul className="rows">{events.slice(0, 6).map(row)}</ul>
            {events.length > 6 ? <details><summary>{o.allDates} ({String(events.length)})</summary><ul className="rows">{events.slice(6).map(row)}</ul></details> : null}
            <p><button type="button" className="second" onClick={() => { save('canspend.ics', 'text/calendar', calendarFile(events, today)); }}>{o.calendar}</button></p>
            <p className="hint">{o.calendarNote}</p>
          </>
        )}
        <p className="note">{o.report}</p>
        <p className="hint">{o.notSupported} <Out href={LINKS.tax[locale]}>{o.officialHelp}</Out></p>
      </section>
    </>
  );
}
