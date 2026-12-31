'use client';
import { addMonths, planGoal, summarize } from '@charles/budget';
import { type HouseholdAssessment, ageOn, householdQuestions, householdTotal, rank, yearAhead } from '@charles/eligibility';
import Link from 'next/link';
import { type ReactNode, useMemo, useState } from 'react';
import { type CalendarEvent, calendarFile, datesFor } from '../lib/calendar.ts';
import { awardDates } from '../lib/school.ts';
import { longDate, money, monthYear, save, shortDate, shortMoney } from '../lib/format.ts';
import { LINKS } from '../lib/links.ts';
import { adultNames } from '../lib/people.ts';
import { type Group, VIEWS, groupOf, kept, payParts } from '../lib/results.ts';
import { isCouple } from '../lib/saved.ts';
import { nextSteps, stageFor, topClaim } from '../lib/steps.ts';
import { Initial } from './art.tsx';
import { Chart } from './chart.tsx';
import { Icon, type IconName } from './icon.tsx';
import { NextQuestion } from './questions.tsx';
import { Split } from './split.tsx';
import { Suggestions } from './suggestions.tsx';
import { useResults, useStore } from './store.tsx';
import { Cents, Check, Gate, Out, Radios } from './ui.tsx';

const ICONS: Record<string, IconName | undefined> = { keep: 'pay', missing: 'benefits', go: 'budget', ahead: 'plans' };

export function Overview() {
  const { t } = useStore();
  return (
    <>
      <Gate title={t.overview.title}><Hello /><Answers /></Gate>
    </>
  );
}

/** A greeting, and what the plan is based on, so it is clear that it is this household's own. */
function Hello() {
  const { t, saved, today, sample, erase } = useStore();
  const o = t.overview;
  const h = t.home;
  const [sure, setSure] = useState(false);
  const hour = new Date().getHours();
  const adults = saved.people.slice(0, isCouple(saved) ? 2 : 1);
  return (
    <div className="hello" data-hue="sky">
      <div>
        <h1>{o.title}</h1>
        <p className="hi">{o.helloName(o.hello[hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'], saved.people[0]?.name.trim() ?? '')}</p>
        <p className="made"><span className="faces" aria-hidden="true">{adults.map((p, i) => <Initial key={p.name + String(i)} name={p.name} n={i} />)}{saved.kids.map((k, i) => <Initial key={`k${String(i)}`} name={k.name} n={i + 2} />)}</span>{o.madeFor(adults.map((p) => String(ageOn(p.birthDate, today))), saved.kids.length, t.provinces[saved.province])}</p>
        {sample ? null : sure
          ? <p className="notyou"><span>{h.resetSure}</span> <button type="button" className="quiet" onClick={erase}>{h.resetYes}</button> <button type="button" className="quiet" onClick={() => { setSure(false); }}>{h.resetNo}</button></p>
          : <p className="notyou"><button type="button" className="quiet" onClick={() => { setSure(true); }}>{h.reset}</button></p>}
      </div>
    </div>
  );
}

/** What to do next, worked out from the answers so far. */
function Steps({ all, questionsLeft }: { all: HouseholdAssessment[]; questionsLeft: number }) {
  const { t, locale, saved } = useStore();
  const o = t.overview;
  const ranked = rank(all) as HouseholdAssessment[];
  const steps = nextSteps(saved, isCouple(saved) ? 2 : 1, ranked, questionsLeft);
  const first = topClaim(ranked);
  const done = steps.filter((s) => s.done).length;
  const pages = { answers: 'overview#question', file: 'taxes', claim: 'benefits', budget: 'budget', goal: 'budget', bills: 'bills' } as const;
  return (
    <section className="card">
      <h2>{o.steps}</h2>
      <p className="hint">{o.stepsDone(done, steps.length)}</p>
      <progress aria-label={o.steps} max={steps.length} value={done} />
      <ol className="steps">
        {steps.map((s) => (
          <li key={s.id} className={s.done ? 'done' : undefined}>
            <span className="tick">{s.done ? <Icon name="check" /> : null}</span>
            <div>
              <Link href={`/${locale}/${pages[s.id]}`}>{o.stepTexts[s.id][0]}</Link> <span className="hint">({s.done ? o.stepDone : o.stepToDo})</span>
              {s.done ? null : <p className="hint">{s.id === 'claim' && first ? o.claimStart(first.program.name[locale]) : o.stepTexts[s.id][1]}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** What usually matters at this age. Closed at first, because it is background reading. */
function Stage() {
  const { t, locale, saved, today } = useStore();
  const o = t.overview;
  const stage = stageFor(ageOn(saved.people[0]?.birthDate ?? today, today));
  const [name, goal, advice] = t.ages.stages[stage];
  return (
    <details className="card">
      <summary><h2>{name}</h2></summary>
      <p className="hint">{o.stage}</p>
      <p>{goal}</p>
      <ul>{advice.map((a) => <li key={a}>{a}</li>)}</ul>
      <p><Link href={`/${locale}/ages#${stage}`}>{o.stageLink}</Link></p>
    </details>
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
  const viewed = adultView === null ? all : all.filter((a) => a.subject.adult === adultView);
  // The same three counts as the first three parts of the Benefits page.
  const tally = (['now', 'tax', 'check'] as const).map((id) => {
    const groups: readonly Group[] = VIEWS.find((v) => v.id === id)?.groups ?? [];
    return { id, count: viewed.filter((x) => groups.includes(groupOf(x))).length };
  });
  const budget = summarize(saved.items, saved.goals, adults, saved.split, today);
  const leftCents = adultView === null ? budget.leftCents : (budget.people[adultView]?.leftCents ?? 0);
  const parts = situation.tax ? payParts(situation.tax, adultView) : null;
  // A month's money as one bar: what is spent, what goes to goals and what is left. Only for the whole household, where the three add up to what comes in.
  const month = adultView === null && budget.incomeCents > 0 && budget.leftCents >= 0
    ? [{ id: 'federal', label: t.budget.spending, cents: budget.expenseCents }, { id: 'provincial', label: t.budget.goals, cents: budget.goalCents }, { id: 'keep', label: t.budget.left, cents: budget.leftCents }] as const
    : null;
  const questions = householdQuestions(all);
  const [question] = questions;
  const unchecked = all.filter((a) => a.outcome === 'needs-info').length;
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
  const awards = awardDates(saved.awards, today);
  const events = [...official, ...changes, ...checks, ...awards].sort((a, b) => a.date.localeCompare(b.date));
  // The next few dates, and always the ones this person added.
  const own = new Set([...checks, ...awards].map((e) => e.id));
  const soon = events.filter((e, i) => i < 4 || own.has(e.id));
  const later = events.filter((e) => !soon.includes(e));
  const row = (e: CalendarEvent) => (
    <li key={e.id} className="date">
      <span className="day" aria-hidden="true">{shortDate(e.date, locale)}</span>
      <div>
        <strong>{e.title}</strong><br /><span className="hint">{longDate(e.date, locale)}{e.note ? `. ${e.note}` : ''}</span>
        {e.url ? <><br /><Out href={e.url}>{o.dateSource}</Out></> : null}
      </div>
    </li>
  );

  const stat = (id: string, page: string, title: string, body: ReactNode, className = 'stat', side: ReactNode = null) => saved.hiddenSections.includes(id) ? null : (
    <section className={`${className} at-${id}`} key={id}>
      <div>
        <h2>{ICONS[id] ? <Icon name={ICONS[id]} /> : null}<Link href={`/${locale}/${page}`}>{title}</Link></h2>
        {body}
      </div>
      {side}
    </section>
  );
  const titles: [string, string][] = [['keep', o.keep], ['missing', o.missing], ['go', o.go], ['ahead', o.ahead]];
  const goal = saved.goals.find((g) => g.targetCents > 0);
  const others = saved.goals.filter((g) => g.targetCents > 0 && g !== goal).slice(0, 2);
  const monthly = goal ? planGoal(goal, today).monthlyCents : 0;
  // The months it takes to reach the first goal at its monthly amount.
  const months = goal && monthly > 0 ? Math.min(60, Math.ceil((goal.targetCents - goal.savedCents) / monthly)) : 0;
  const path = goal && months >= 2 ? Array.from({ length: months + 1 }, (_, i) => Math.min(goal.targetCents, goal.savedCents + monthly * i)) : null;
  const due = waiting.filter((w) => w.on <= today);

  return (
    <>
      {names.length > 1 ? <Radios switcher legend={t.common.view} value={view} options={[['all', t.common.everyone], ['0', names[0] ?? ''], ['1', names[1] ?? '']]} onChange={setView} /> : null}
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
      <div className="numbers">
        {stat('missing', 'benefits', o.missing, total.maxCents > 0
          ? <><p className="big">{total.minCents === total.maxCents ? null : <small>{o.upTo} </small>}<Cents value={total.maxCents} whole /></p><p className="hint">{o.inYear}</p></>
          : <p>{total.onceMaxCents > 0 ? o.once(money(total.onceMaxCents, locale, true)) : unchecked > 0 ? o.missingCheck(unchecked) : o.missingNone}</p>, total.counted.length > 0 ? 'stat gold' : 'stat', <ul className="tally">{tally.map((x) => <li key={x.id}><strong>{String(x.count)}</strong> {t.benefits.views[x.id][0]}</li>)}</ul>)}
        {stat('keep', 'pay', o.keep, tax ? (
          <>
            <p className="big"><Cents value={Math.round(tax.keep / 12)} whole /> <small>{t.common.month}</small></p>
            <p className="hint">{o.keepNote(money(tax.gross, locale, true))}</p>
            {parts ? <Split locale={locale} parts={[{ id: 'keep', label: t.pay.keep, cents: parts.keep }, { id: 'federal', label: t.pay.federal, cents: parts.federal }, { id: 'provincial', label: saved.province === 'on' ? t.pay.provincial : t.pay.noProvincial, cents: parts.provincial }, { id: 'cpp', label: t.pay.cpp, cents: parts.cpp }]} /> : null}
          </>
        ) : null)}
        {stat('go', 'budget', o.go, saved.items.length === 0 ? <p>{o.noBudget}</p> : <><p className="big"><Cents value={Math.abs(leftCents)} whole /></p><p className="hint">{leftCents < 0 ? o.over : o.left}</p>{month ? <Split locale={locale} parts={month} /> : null}</>)}
        {stat('ahead', 'plans', o.ahead, goal ? (
          <>
            <p className="big"><Cents value={goal.savedCents} whole /> <small>{o.ofGoal(money(goal.targetCents, locale, true))}</small></p>
            <progress aria-label={goal.name} max={goal.targetCents} value={Math.min(goal.savedCents, goal.targetCents)} />
            <p className="hint">{goal.name}{monthly > 0 ? ` · ${money(monthly, locale, true)} ${t.common.month}` : ''}</p>
            {path ? (
              <Chart
                small
                label={t.chart.goalPath}
                xs={path.map((_, i) => i)}
                lines={[{ name: t.chart.saved, values: path, tone: 'goal' }]}
                xText={(i) => monthYear(addMonths(today, i), locale)}
                yText={(y) => money(y, locale, true)}
                yTick={(y) => shortMoney(y, locale)}
                mark={(path.at(-1) ?? 0) >= goal.targetCents ? { x: months, text: t.chart.reached(monthYear(addMonths(today, months), locale)) } : undefined}
                xHead={t.chart.month}
                tableLabel={t.chart.table}
              />
            ) : null}
            {others.length > 0 ? <ul className="more-goals">{others.map((g) => <li key={g.id}><span>{g.name}</span><span><Cents value={g.savedCents} whole /> <small>{o.ofGoal(money(g.targetCents, locale, true))}</small></span><progress aria-label={g.name} max={g.targetCents} value={Math.min(g.savedCents, g.targetCents)} /></li>)}</ul> : null}
          </>
        ) : <p>{saved.goals.length === 0 ? o.noGoals : o.goals(saved.goals.length)}</p>)}
      </div>
      {tax && !tax.complete && !saved.hiddenSections.includes('keep') ? <p className="note">{o.noProvince}</p> : null}
      {situation.tax?.omissions.includes('provincial-basic') && !saved.hiddenSections.includes('keep') ? <p className="note">{o.basicProvince}</p> : null}
      {question ? <section className="card" id="question"><h2>{o.nextQuestion}</h2><NextQuestion /></section> : null}
      <Suggestions choices={situation.tax?.choices} all={adultView === null ? all : all.filter((a) => a.subject.adult === adultView)} />
      <div className="plan">
        <Steps all={all} questionsLeft={questions.length} />
        <section className="card">
          <h2>{o.coming}</h2>
          {events.length === 0 ? <p>{o.comingNone}</p> : (
            <>
              <ul className="rows">{soon.map(row)}</ul>
              {later.length > 0 ? <details><summary>{o.allDates} ({String(later.length)})</summary><ul className="rows">{later.map(row)}</ul></details> : null}
              <p><button type="button" className="second" onClick={() => { save('canspend.ics', 'text/calendar', calendarFile(events, today)); }}>{o.calendar}</button></p>
              <p className="hint">{o.calendarNote}</p>
            </>
          )}
        </section>
      </div>
      <Stage />
      <details className="card">
        <summary><h2>{o.customize}</h2></summary>
        <fieldset className="field">
          <legend>{o.customizeNote}</legend>
          <div className="choices row">{titles.map(([id, title]) => <Check key={id} label={title} checked={!saved.hiddenSections.includes(id)} onChange={(on) => { update((s) => ({ ...s, hiddenSections: on ? s.hiddenSections.filter((x) => x !== id) : [...s.hiddenSections, id] })); }} />)}</div>
        </fieldset>
      </details>
      <p className="note">{o.report}</p>
      <p className="hint">{o.notSupported} <Out href={LINKS.tax[locale]}>{o.officialHelp}</Out></p>
    </>
  );
}
