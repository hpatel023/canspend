'use client';
import { type Claim, type HouseholdAssessment, type Period, QUESTIONS, amountsOutdated, householdTotal } from '@charles/eligibility';
import Link from 'next/link';
import { type ReactNode, useEffect, useState } from 'react';
import { amountNotes, describe, wordsFor } from '../lib/describe.ts';
import { longDate, money } from '../lib/format.ts';
import { LINKS } from '../lib/links.ts';
import { adultNames, kidName, patch, without } from '../lib/people.ts';
import { type Group, ROUTINE, VIEWS, type ViewId, claimFrom, groupOf, inPlanOrder, worthChecking } from '../lib/results.ts';
import type { ClaimStatus, Tracked } from '../lib/saved.ts';
import { ClaimRecord } from './claim.tsx';
import { Icon, type IconName } from './icon.tsx';
import { NextQuestion } from './questions.tsx';
import { HowAmount } from './working.tsx';
import { useResults, useStore } from './store.tsx';
import { Cents, DateField, Gate, MoneyField, Out, PageHead, Select } from './ui.tsx';

const ICONS: Record<string, IconName> = { benefit: 'pay', 'refundable-credit': 'taxes', 'non-refundable-credit': 'taxes', deduction: 'taxes', grant: 'star', rebate: 'bills', 'registered-plan': 'plans', loan: 'key' };
/** Rows shown before "Show more". */
const PAGE = 10;
const STATUSES = ['not-started', 'gathering', 'submitted', 'waiting', 'approved', 'refused', 'received'] as const;
const TAX_TYPES = new Set(['deduction', 'non-refundable-credit', 'refundable-credit']);
const FRESH: Tracked = { status: 'not-started', done: [] };

export function Benefits() {
  return (
    <>
      <PageHead page="benefits" />
      <Gate><Plan /></Gate>
    </>
  );
}

function Plan() {
  const { t, locale, saved } = useStore();
  const results = useResults();
  // A claim being tracked stays where it is until the page is opened again, so it does not jump away while someone is typing.
  const [held, setHeld] = useState<Record<string, Group>>({});
  const [chosen, setChosen] = useState<ViewId | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [target, setTarget] = useState<string | null>(null);
  const ready = results !== null;
  useEffect(() => {
    const look = (): void => {
      if (window.location.hash === '') return;
      setTarget(decodeURIComponent(window.location.hash.slice(1)));
      setChosen(null);
    };
    look();
    window.addEventListener('hashchange', look);
    return () => { window.removeEventListener('hashchange', look); };
  }, []);
  useEffect(() => {
    if (target !== null && ready) document.getElementById(target)?.scrollIntoView();
  }, [target, ready]);
  if (!results) return null;
  const b = t.benefits;
  const total = householdTotal(results.all);
  // Among programs still to check, the large and widely received ones come first.
  const familiar = worthChecking(results.all);
  const sorted = [...familiar, ...inPlanOrder(results.all).filter((a) => !familiar.includes(a))];
  const received = Object.values(saved.tracked).reduce((n, x) => n + (x.receivedCents ?? 0), 0);
  const inGroup = (group: Group) => sorted.filter((a) => (held[a.key] ?? groupOf(a)) === group);
  const counts = VIEWS.map((v) => ({ ...v, count: v.groups.reduce((n, g) => n + inGroup(g).length, 0) }));
  // A link to one program opens the part it is in.
  const linked = sorted.find((a) => a.key === target);
  const view = counts.find((v) => v.id === chosen)
    ?? (linked ? counts.find((v) => (v.groups as readonly Group[]).includes(groupOf(linked))) : undefined)
    ?? counts.find((v) => v.groups.some((g) => inGroup(g).some((a) => !ROUTINE.has(a.program.id)))) ?? counts[0];
  if (!view) return null;
  const row = (a: HouseholdAssessment, group: Group) => <li key={a.key}><Row a={a} group={group} start={a.key === target} onTrack={() => { setHeld((h) => ({ ...h, [a.key]: group })); }} /></li>;
  return (
    <>
      <section className={total.counted.length > 0 ? 'found' : 'found none'}>
        <h2>{b.total}</h2>
        {total.counted.length > 0 ? (
          <>
            {total.maxCents > 0 ? <p className="big">{total.minCents === total.maxCents ? null : <><Cents value={total.minCents} whole /> – </>}<Cents value={total.maxCents} whole /> <small>{t.common.year}</small></p> : null}
            {total.onceMaxCents > 0 ? <p>{t.overview.once(money(total.onceMaxCents, locale, true))}</p> : null}
            <p className="small">{b.totalNote}</p>
          </>
        ) : <p>{b.noTotal}</p>}
        {received > 0 ? <p>{b.receivedTotal}: <strong><Cents value={received} /></strong></p> : null}
      </section>
      <section className="card">
        <h2>{b.quick}</h2>
        <NextQuestion />
      </section>
      <div className="pick" role="group" aria-label={b.filter}>
        {counts.map((v) => <button key={v.id} type="button" aria-pressed={v.id === view.id} disabled={v.count === 0} onClick={() => { setChosen(v.id); setLimit(PAGE); }}>{b.views[v.id][0]} <span className="count">{String(v.count)}</span></button>)}
      </div>
      <p className="hint">{b.views[view.id][1]}</p>
      {view.id === 'now' || view.id === 'tax' ? <p><Link className="button second" href={`/${locale}/papers`}><Icon name="papers" />{t.papers.open}</Link></p> : null}
      {view.groups.map((group) => {
        const all = inGroup(group);
        const basic = all.filter((a) => group === 'tax' && ROUTINE.has(a.program.id));
        // Folded away only when there is something more useful to show.
        const routine = basic.length === all.length ? [] : basic;
        const list = all.filter((a) => !routine.includes(a));
        if (all.length === 0) return null;
        const at = linked ? list.indexOf(linked) : -1;
        const shown = list.slice(0, Math.max(limit, at + 1));
        return (
          <section key={group} data-group={group}>
            <h2>{b.groups[group]}</h2>
            {group === 'gateway' ? <p className="hint">{b.groups.gatewayNote}</p> : null}
            <ul className="benefits">{shown.map((a) => row(a, group))}</ul>
            {shown.length < list.length ? <p><button type="button" className="second" onClick={() => { setLimit(limit + PAGE * 2); }}>{b.showMore(list.length - shown.length)}</button></p> : null}
            {routine.length > 0 ? <details open={linked !== undefined && routine.includes(linked)}><summary>{b.routine(routine.length)}</summary><p className="hint">{b.routineNote}</p><ul className="benefits">{routine.map((a) => row(a, group))}</ul></details> : null}
          </section>
        );
      })}
      <p className="note">{saved.province === 'on' ? b.inOntario : saved.province === 'qc' ? b.inQuebec : b.otherProvince}</p>
      <section>
        <h2>{t.owed.title}</h2>
        <p>{t.owed.note}</p>
        <ul className="rows">{t.owed.items.map(([key, name, text]) => <li key={key}><Out href={LINKS[key][locale]}>{name}</Out><br /><span className="hint">{text}</span></li>)}</ul>
      </section>
      <p className="note">{b.scam}</p>
      <p className="hint"><Link href={`/${locale}/programs`}>{t.footer.programs}</Link></p>
    </>
  );
}

export function amountText(a: HouseholdAssessment, locale: 'en' | 'fr', t: ReturnType<typeof useStore>['t']): string {
  const v = a.value;
  const per = (p: Period): string => (p === 'once' ? t.benefits.value.once : t.period[p]);
  if (v.kind === 'exact') return `${money(v.cents, locale)} ${per(v.period)}`;
  if (v.kind === 'range') return `${v.minCents === 0 ? t.overview.upTo : `${money(v.minCents, locale)} –`} ${money(v.maxCents, locale)} ${per(v.period)}`;
  return v.missing.length > 0 ? t.benefits.value.unknownAsk : t.benefits.value.none;
}

/** One line for each program. Opening it shows what to do first, then the reasons and sources. */
function Row({ a, group, start, onTrack }: { a: HouseholdAssessment; group: Group; start: boolean; onTrack: () => void }) {
  const { t, locale, saved, update, facts, today } = useStore();
  const b = t.benefits;
  const p = a.program;
  const names = adultNames(saved, t);
  const who = a.subject.child !== undefined ? kidName(saved, a.subject.child, t) : p.assessedOn === 'person' && names.length > 1 ? names[a.subject.adult] : null;
  const tracked = saved.tracked[a.key] ?? FRESH;
  const setClaim = (claim: Claim | ''): void => {
    update((s) => {
      const rest = without(s.claims, a.key);
      return { ...s, claims: claim === '' ? rest : { ...rest, [a.key]: claim } };
    }, t.common.changed);
  };
  const track = (change: Partial<Tracked>): void => {
    onTrack();
    const claim = change.status === undefined ? undefined : claimFrom(change.status);
    update((s) => ({ ...s, claims: claim === undefined ? s.claims : { ...s.claims, [a.key]: claim }, tracked: { ...s.tracked, [a.key]: { ...FRESH, ...s.tracked[a.key], ...change } } }));
  };
  const needs = [...new Set(a.ask.map((m) => (m.need === 'income' ? t.benefits.incomeAsk : (QUESTIONS.find((q) => q.input === m.input)?.text[locale] ?? wordsFor(m.input, locale)))))];
  const why: ReactNode[] = a.verdict.because.map(({ condition, met }, i) => (
    <li key={i} className={met ? 'met' : 'unmet'}><span className="mark">{met ? b.met : b.notMet}</span> {describe(condition, locale, t)}</li>
  ));
  const active = group === 'gateway' || group === 'claim' || group === 'claimed' || group === 'tax' || group === 'plan';
  const closed = a.outcome === 'not-eligible' || a.outcome === 'not-available';
  const worth = closed ? null : group === 'info' ? b.toAnswer(needs.length) : a.value.kind !== 'unknown' ? amountText(a, locale, t) : TAX_TYPES.has(p.type) ? b.lowersTax : b.varies;
  return (
    <article className="benefit" id={a.key} data-program={p.id} aria-label={who ? `${p.name[locale]}, ${who}` : p.name[locale]}>
      <details open={start || undefined}>
        <summary>
          <Icon name={ICONS[p.type] ?? 'benefits'} />
          <span className="what"><h3>{p.name[locale]}</h3><span className="hint">{who ? `${b.forWhom} ${who} · ` : ''}{t.types[p.type]}</span></span>
          {worth === null ? null : <span className={a.value.kind === 'unknown' || group === 'info' ? 'worth soft' : 'worth'}>{worth}</span>}
        </summary>
        <div className="inside">
          <p className="tags"><span className={`tag ${a.outcome}`}>{t.outcome[a.outcome]}</span>{a.outcome === 'likely' ? <span className="tag">{t.confidence[a.confidence]}</span> : null}{a.verdict.discretionary.length > 0 ? <span className="tag">{b.decides}</span> : null}</p>
          <p className="hint">{p.agency[locale]}</p>
          {closed || p.amount.kind !== 'unknown' ? null : <p>{p.amount.reason[locale]}</p>}
          {needs.length > 0 && a.outcome === 'needs-info' ? <><h4>{b.needs}</h4><ul>{needs.map((n) => <li key={n}>{n}</li>)}</ul></> : null}
          {p.unlocks.length > 0 && active ? <p className="note">{b.unlocks}: {p.unlocks.map((id) => facts?.programs.find((x) => x.id === id)?.name[locale] ?? id).join(', ')}</p> : null}
          {group === 'receiving' && a.claim === null ? <p className="note">{b.auto}</p> : null}
          {group === 'no' && why.length > 0 ? <><h4>{b.whyNot}</h4><ul className="why">{why}</ul></> : null}
          {group === 'no' ? null : <ClaimRecord program={p} locale={locale} done={tracked.done} onTick={(i) => { track({ done: tracked.done.includes(i) ? tracked.done.filter((x) => x !== i) : [...tracked.done, i] }); }} />}
          {active || saved.tracked[a.key] ? (
            <div className="group">
              <Select label={b.tracker} value={tracked.status} options={STATUSES.map((s) => [s, b.statuses[s]] as const)} onChange={(status: ClaimStatus) => { track({ status }); }} />
              {tracked.status === 'submitted' || tracked.status === 'waiting' ? (
                <>
                  <DateField label={b.submittedOn} value={tracked.submittedOn ?? ''} onChange={(submittedOn) => { track({ submittedOn }); }} />
                  <DateField label={b.remindOn} hint={p.claim?.processingTime ? b.remindNote(p.claim.processingTime[locale]) : undefined} value={tracked.remindOn ?? ''} onChange={(remindOn) => { track({ remindOn }); }} />
                </>
              ) : null}
              {tracked.status === 'refused' ? <p className="note">{p.claim?.ifRefused[locale]} {b.refusedHelp}</p> : null}
              {tracked.status === 'received' ? <Received claimKey={a.key} cents={tracked.receivedCents ?? 0} onChange={(receivedCents) => { track({ receivedCents }); }} /> : null}
            </div>
          ) : null}
          <Select label={b.mark} value={a.claim ?? ''} options={[['', t.common.choose], ['receiving', b.receiving], ['claimed', b.claimed], ['not-receiving', b.notReceiving], ['not-for-me', b.notForMe]]} onChange={(v) => { setClaim(v); }} />
          {group !== 'no' && why.length > 0 ? <details><summary>{b.why}</summary><ul className="why">{why}</ul></details> : null}
          {a.value.kind === 'unknown' || group === 'no' ? null : (
            <details>
              <summary>{b.amountHow}</summary>
              <p>{a.incomeYear === null ? null : `${b.incomeYear(a.incomeYear)} `}{a.value.kind === 'range' ? b.range : null}{p.amount.kind === 'range' && a.value.kind === 'exact' ? b.fromTax : null}</p>
              {a.incomeEstimated && a.program.incomeYearUsed !== null ? <p className="note">{b.incomeEstimated(a.incomeYear ?? 0)}</p> : null}
              <HowAmount a={a} />
            </details>
          )}
          {closed ? null : amountNotes(p, locale, t).map((n) => <p key={n} className="hint">{n}</p>)}
          {!closed && amountsOutdated(p, today) ? <p className="note">{t.programs.outdated}</p> : null}
          <p className="hint"><Link href={`/${locale}/programs/${p.id}`}>{b.person}</Link> · {b.verified} {p.verifiedOn ? longDate(p.verifiedOn, locale) : null}</p>
        </div>
      </details>
    </article>
  );
}

/** Money that arrived can go straight to a goal. */
function Received({ claimKey, cents, onChange }: { claimKey: string; cents: number; onChange: (cents: number) => void }) {
  const { t, saved, update, locale } = useStore();
  const [goal, setGoal] = useState('');
  const [sent, setSent] = useState(false);
  if (sent) return <p role="status">{t.benefits.sent}</p>;
  return (
    <>
      <MoneyField key={claimKey} label={t.benefits.receivedAmount} value={cents} onChange={onChange} />
      {saved.goals.length === 0 ? <p className="hint"><Link href={`/${locale}/budget`}>{t.budget.addGoal}</Link></p> : (
        <>
          <Select label={t.benefits.toGoal} value={goal} options={[['', t.common.choose], ...saved.goals.map((g) => [g.id, g.name] as [string, string])]} onChange={setGoal} />
          <button type="button" className="second" disabled={goal === '' || cents === 0} onClick={() => {
            update((s) => ({ ...s, goals: patch(s.goals, goal, { savedCents: (s.goals.find((g) => g.id === goal)?.savedCents ?? 0) + cents }) }), t.benefits.sent);
            setSent(true);
          }}>{t.common.add}</button>
        </>
      )}
    </>
  );
}
