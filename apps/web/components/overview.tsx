'use client';
import { summarize } from '@charles/budget';
import { householdQuestions, householdTotal, yearAhead } from '@charles/eligibility';
import Link from 'next/link';
import { type ReactNode, useMemo, useState } from 'react';
import { type CalendarEvent, calendarFile, datesFor } from '../lib/calendar.ts';
import { awardDates } from '../lib/school.ts';
import { longDate, money, save } from '../lib/format.ts';
import { LINKS } from '../lib/links.ts';
import { adultNames } from '../lib/people.ts';
import { kept } from '../lib/results.ts';
import { isCouple } from '../lib/saved.ts';
import { NextQuestion } from './questions.tsx';
import { useResults, useStore } from './store.tsx';
import { Cents, Gate, Out, Radios } from './ui.tsx';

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
  const { t, locale, saved, today, facts, update } = useStore();
  const [view, setView] = useState<'all' | '0' | '1'>('all');
  const results = useResults();
  const o = t.overview;
  const ahead = useMemo(() => (facts && results ? yearAhead(facts.programs, results.profile, today, facts.tables) : []), [facts, results, today]);
  if (!results || !facts) return null;
  const { all, situation } = results;
  const adults = isCouple(saved) ? 2 : 1;
  const adultView = adults === 1 || view === 'all' ? null : Number(view);
  const tax = situation.tax ? kept(situation.tax, adultView) : null;
  // One adult's view holds the programs that adult would claim.
  const total = householdTotal(adultView === null ? all : all.filter((a) => a.subject.adult === adultView));
  const budget = summarize(saved.items, saved.goals, adults, saved.split, today);
  const leftCents = adultView === null ? budget.leftCents : (budget.people[adultView]?.leftCents ?? 0);
  const noAmount = total.leftOut.filter((l) => l.because === 'no-amount').length;
  const [question] = householdQuestions(all);
  const names = adultNames(saved, t);
  const unfiled = saved.people.slice(0, adults).some((p) => p.answers['person.filedLatestReturn'] === false);
  const unfiledYears = [...new Set(saved.people.slice(0, adults).flatMap((p) => p.unfiled))].sort();
  const changedThisYear = saved.relationship !== 'single' && saved.relationshipSince.startsWith(today.slice(0, 4));
  const waiting = all.filter((a) => ['submitted', 'waiting'].includes(saved.tracked[a.key]?.status ?? '') && (saved.tracked[a.key]?.remindOn ?? '') !== '').map((a) => ({ a, on: saved.tracked[a.key]?.remindOn ?? '' }));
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
  const checks = waiting.filter((w) => w.on > today).map(({ a, on }): CalendarEvent => ({ id: `check-${a.key.replaceAll(':', '-')}`, date: on, title: o.checkOn(a.program.name[locale]), note: o.checkOnNote }));
  const events = [...official, ...changes, ...checks, ...awardDates(saved.awards, today)].sort((a, b) => a.date.localeCompare(b.date));
  const row = (e: CalendarEvent) => (
    <li key={e.id}>
      <strong>{longDate(e.date, locale)}</strong><br />{e.title}
      {e.note ? <><br /><span className="hint">{e.note}</span></> : null}
      {e.url ? <><br /><Out href={e.url}>{o.dateSource}</Out></> : null}
    </li>
  );

  const card = (id: string, title: string, body: ReactNode, className = 'card') => saved.hiddenSections.includes(id) ? null : (
    <section className={className} key={id}>
      <h2>{title}</h2>
      {body}
      <button type="button" className="quiet" aria-label={`${t.common.hide}: ${title}`} onClick={() => { update((s) => ({ ...s, hiddenSections: [...s.hiddenSections, id] }), t.common.changed); }}>{t.common.hide}</button>
    </section>
  );
  const titles: [string, string][] = [['keep', o.keep], ['missing', o.missing], ['go', o.go], ['ahead', o.ahead]];
  const due = waiting.filter((w) => w.on <= today);

  return (
    <>
      {names.length > 1 ? <Radios legend={t.common.view} value={view} options={[['all', t.common.everyone], ['0', names[0] ?? ''], ['1', names[1] ?? '']]} onChange={setView} /> : null}
      {due.length > 0 ? <section className="note"><h2>{o.due}</h2><ul>{due.map(({ a }) => <li key={a.key}><Link href={`/${locale}/benefits`}>{a.program.name[locale]}</Link></li>)}</ul></section> : null}
      {changedThisYear ? <p className="note">{o.statusChanged}</p> : null}
      {unfiledYears.length > 0 && !unfiled ? <p className="note">{o.olderReturns(unfiledYears.join(', '))} <Out href={LINKS.clinics[locale]}>{o.fileLink}</Out></p> : null}
      {unfiled ? (
        <section className="card claim">
          <h2>{o.fileFirst}</h2>
          <p>{o.fileWhy}</p>
          {unfiledYears.length > 0 ? <p>{o.olderReturns(unfiledYears.join(', '))}</p> : null}
          <p><Out href={LINKS.clinics[locale]}>{o.fileLink}</Out></p>
        </section>
      ) : null}
      <div className="four">
        {card('keep', o.keep, (
          <>
            {tax ? (
              <>
                <p className="big"><Cents value={Math.round(tax.keep / 12)} whole /> <small>{t.common.month}</small></p>
                <p className="hint">{o.keepNote(money(tax.gross, locale, true))}</p>
                {tax.complete ? null : <p className="note">{o.noProvince}</p>}
              </>
            ) : null}
            <Link className="button" href={`/${locale}/pay`}>{o.seePay}</Link>
          </>
        ))}
        {card('missing', o.missing, (
          <>
            {total.counted.length > 0 ? (
              <>
                {total.maxCents > 0 ? <><p className="big">{total.minCents === total.maxCents ? null : <small>{o.upTo} </small>}<Cents value={total.maxCents} whole /></p>
                <p className="hint">{o.inYear}</p></> : null}
              </>
            ) : <p>{o.missingNone}</p>}
            {total.onceMaxCents > 0 ? <p>{o.once(money(total.onceMaxCents, locale, true))}</p> : null}
            {noAmount > 0 ? <p className="hint">{o.leftOut(noAmount)}</p> : null}
            <Link className="button" href={`/${locale}/benefits`}>{o.seeBenefits}</Link>
          </>
        ), total.counted.length > 0 ? 'card claim' : 'card')}
        {card('go', o.go, (
          <>
            {saved.items.length === 0 ? <p>{o.noBudget}</p> : (
              <>
                <p className="big"><Cents value={Math.abs(leftCents)} whole /></p>
                <p className="hint">{leftCents < 0 ? o.over : o.left}</p>
              </>
            )}
            <Link className="button" href={`/${locale}/budget`}>{o.seeBudget}</Link>
          </>
        ))}
        {card('ahead', o.ahead, (
          <>
            <p>{saved.goals.length === 0 ? o.noGoals : o.goals(saved.goals.length)}</p>
            <Link className="button" href={`/${locale}/plans`}>{o.seePlans}</Link>
          </>
        ))}
      </div>
      {saved.hiddenSections.length > 0 ? <details><summary>{o.sections} ({String(saved.hiddenSections.length)})</summary><ul className="rows">{titles.filter(([id]) => saved.hiddenSections.includes(id)).map(([id, title]) => <li key={id} className="line"><span>{title}</span><button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, hiddenSections: s.hiddenSections.filter((x) => x !== id) })); }}>{t.common.showAgain}</button></li>)}</ul></details> : null}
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
