'use client';
import { type Claim, type HouseholdAssessment, type Period, QUESTIONS, amountsOutdated, householdTotal, rank } from '@charles/eligibility';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { amountNotes, describe, wordsFor } from '../lib/describe.ts';
import { longDate, money } from '../lib/format.ts';
import { LINKS } from '../lib/links.ts';
import { adultNames, kidName, patch, without } from '../lib/people.ts';
import { type Group, claimFrom, groupOf } from '../lib/results.ts';
import type { ClaimStatus, Tracked } from '../lib/saved.ts';
import { ClaimRecord } from './claim.tsx';
import { NextQuestion } from './questions.tsx';
import { HowAmount } from './working.tsx';
import { useResults, useStore } from './store.tsx';
import { Cents, DateField, Gate, MoneyField, Out, Select } from './ui.tsx';

const ORDER: Group[] = ['gateway', 'claim', 'claimed', 'tax', 'plan', 'info', 'receiving', 'no', 'hidden'];
/** Shown open: these are the things to act on. */
const OPEN = new Set<Group>(['gateway', 'claim', 'claimed', 'tax']);
const STATUSES = ['not-started', 'gathering', 'submitted', 'waiting', 'approved', 'refused', 'received'] as const;
const FRESH: Tracked = { status: 'not-started', done: [] };

export function Benefits() {
  const { t } = useStore();
  return (
    <>
      <h1>{t.benefits.title}</h1>
      <p>{t.benefits.intro}</p>
      <Gate><Plan /></Gate>
    </>
  );
}

function Plan() {
  const { t, locale, saved } = useStore();
  const results = useResults();
  // A claim being tracked stays where it is until the page is opened again, so it does not jump away while someone is typing.
  const [held, setHeld] = useState<Record<string, Group>>({});
  if (!results) return null;
  const b = t.benefits;
  const total = householdTotal(results.all);
  // A deadline moves a claim up within its group; value decides the rest.
  const sorted = (rank(results.all) as HouseholdAssessment[]).map((a, i) => ({ a, i })).sort((x, y) => Number(y.a.program.deadline !== null) - Number(x.a.program.deadline !== null) || x.i - y.i).map(({ a }) => a);
  const received = Object.values(saved.tracked).reduce((n, x) => n + (x.receivedCents ?? 0), 0);
  return (
    <>
      <section className={total.counted.length > 0 ? 'card claim' : 'card'}>
        <h2>{b.total}</h2>
        {total.counted.length > 0 ? (
          <>
            {total.maxCents > 0 ? <p className="big">{total.minCents === total.maxCents ? null : <><Cents value={total.minCents} whole /> – </>}<Cents value={total.maxCents} whole /> <small>{t.common.year}</small></p> : null}
            {total.onceMaxCents > 0 ? <p>{t.overview.once(money(total.onceMaxCents, locale, true))}</p> : null}
            <p className="hint">{b.totalNote}</p>
          </>
        ) : <p>{b.noTotal}</p>}
        {received > 0 ? <p>{b.receivedTotal}: <strong><Cents value={received} /></strong></p> : null}
      </section>
      <p className="note">{saved.province === 'on' ? b.inOntario : saved.province === 'qc' ? b.inQuebec : b.otherProvince}</p>
      <section className="card">
        <h2>{b.quick}</h2>
        <NextQuestion />
      </section>
      {ORDER.map((group) => {
        const list = sorted.filter((a) => (held[a.key] ?? groupOf(a)) === group);
        if (list.length === 0) return null;
        const cards = <ul className="cards">{list.map((a) => <li key={a.key}><Card a={a} group={group} onTrack={() => { setHeld((h) => ({ ...h, [a.key]: group })); }} /></li>)}</ul>;
        const heading = `${b.groups[group]} (${String(list.length)})`;
        return OPEN.has(group) ? (
          <section key={group} data-group={group}>
            <h2>{heading}</h2>
            {group === 'gateway' ? <p className="hint">{b.groups.gatewayNote}</p> : null}
            {cards}
          </section>
        ) : <details key={group} data-group={group}><summary><h2>{heading}</h2></summary>{cards}</details>;
      })}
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

function Card({ a, group, onTrack }: { a: HouseholdAssessment; group: Group; onTrack: () => void }) {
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
  return (
    <article className="card" data-program={p.id} aria-label={who ? `${p.name[locale]}, ${who}` : p.name[locale]}>
      <h3>{p.name[locale]}</h3>
      <p className="tags"><span className={`tag ${a.outcome}`}>{t.outcome[a.outcome]}</span> <span className="tag">{t.types[p.type]}</span>{who ? <> <span className="tag">{b.forWhom} {who}</span></> : null}</p>
      {a.outcome === 'not-eligible' || a.outcome === 'not-available' ? null : (
        <p><strong>{p.amount.kind === 'unknown' ? p.amount.reason[locale] : amountText(a, locale, t)}</strong>{a.outcome === 'likely' ? <span className="hint"> {t.confidence[a.confidence]}</span> : null}</p>
      )}
      {a.outcome === 'not-eligible' || a.outcome === 'not-available' ? null : amountNotes(p, locale, t).map((n) => <p key={n} className="hint">{n}</p>)}
      {a.outcome !== 'not-eligible' && a.outcome !== 'not-available' && amountsOutdated(p, today) ? <p className="note">{t.programs.outdated}</p> : null}
      {a.incomeEstimated && a.outcome !== 'not-eligible' && a.program.incomeYearUsed !== null ? <p className="hint">{b.incomeEstimated(a.incomeYear ?? 0)}</p> : null}
      {p.unlocks.length > 0 && active ? <p className="hint">{b.unlocks}: {p.unlocks.map((id) => facts?.programs.find((x) => x.id === id)?.name[locale] ?? id).join(', ')}</p> : null}
      {group === 'receiving' && a.claim === null ? <p className="hint">{b.auto}</p> : null}
      {needs.length > 0 && a.outcome === 'needs-info' ? <><h4>{b.needs}</h4><ul>{needs.map((n) => <li key={n}>{n}</li>)}</ul></> : null}
      {a.verdict.discretionary.length > 0 ? <p className="note">{b.decides}</p> : null}
      <details>
        <summary>{group === 'no' ? b.whyNot : b.details}</summary>
        {why.length > 0 ? <><h4>{group === 'no' ? b.whyNot : b.why}</h4><ul className="why">{why}</ul></> : null}
        {a.value.kind === 'unknown' || group === 'no' ? null : (
          <>
            <h4>{b.amountHow}</h4>
            <p>{a.incomeYear === null ? null : `${b.incomeYear(a.incomeYear)} `}{a.value.kind === 'range' ? b.range : null}{p.amount.kind === 'range' && a.value.kind === 'exact' ? b.fromTax : null}</p>
            <HowAmount a={a} />
          </>
        )}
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
        <p className="hint"><Link href={`/${locale}/programs/${p.id}`}>{b.person}</Link> · {b.verified} {p.verifiedOn ? longDate(p.verifiedOn, locale) : null}</p>
      </details>
      <Select label={b.mark} value={a.claim ?? ''} options={[['', t.common.choose], ['receiving', b.receiving], ['claimed', b.claimed], ['not-receiving', b.notReceiving], ['not-for-me', b.notForMe]]} onChange={(v) => { setClaim(v); }} />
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
