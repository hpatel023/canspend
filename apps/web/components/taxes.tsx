'use client';
import { FREQUENCIES, type Frequency } from '@charles/budget';
import { rank, returnLines, type HouseholdAssessment } from '@charles/eligibility';
import { type IncomeKind, calculatePay } from '@charles/tax-engine';
import Link from 'next/link';
import { useState } from 'react';
import { longDate, money } from '../lib/format.ts';
import { LINKS } from '../lib/links.ts';
import { adultNames, kidName, newId, patch } from '../lib/people.ts';
import { claimsFor } from '../lib/results.ts';
import type { LogKind, Room as RoomRow, RoomPlan } from '../lib/saved.ts';
import { amountText } from './benefits.tsx';
import { useResults, useStore } from './store.tsx';
import { Cents, DateField, Gate, MoneyField, Out, PageHead, Scroll, Select, TextField } from './ui.tsx';

const PARTS = ['summary', 'log', 'check', 'room'] as const;
type Part = (typeof PARTS)[number];

export function Taxes() {
  const { t, locale } = useStore();
  const [part, setPart] = useState<Part>('summary');
  return (
    <>
      <PageHead page="taxes" />
      <p><Out href={LINKS.clinics[locale]}>{t.overview.fileLink}</Out> · <Out href={LINKS.software[locale]}>{t.taxes.filing}</Out></p>
      <Gate>
        <div className="pick" role="group" aria-label={t.taxes.title}>
          {PARTS.map((x) => <button key={x} type="button" aria-pressed={x === part} onClick={() => { setPart(x); }}>{t.taxes.parts[x]}</button>)}
        </div>
        {part === 'summary' ? <Summary /> : part === 'log' ? <Log /> : part === 'check' ? <CheckPay /> : <Room />}
      </Gate>
    </>
  );
}

const TAX_TYPES = new Set(['deduction', 'non-refundable-credit', 'refundable-credit']);
const FROM_INCOME: [IncomeKind[], 'slipEi' | 'slipOas' | 'slipCpp' | 'slipPension' | 'slipRrsp' | 'slipRrif' | 'slipInvest' | 'slipSocial'][] = [
  [['eiRegular', 'eiSpecial'], 'slipEi'], [['oas', 'gis'], 'slipOas'], [['cppBenefits', 'cppDisability'], 'slipCpp'], [['pension'], 'slipPension'], [['rrsp'], 'slipRrsp'], [['rrif'], 'slipRrif'], [['interest', 'eligibleDividends', 'otherDividends'], 'slipInvest'], [['socialAssistance', 'workersCompensation'], 'slipSocial'],
];

function Summary() {
  const { t, locale, saved } = useStore();
  const results = useResults();
  const x = t.taxes;
  const tax = results?.situation.tax;
  if (!results || !tax) return null;
  const names = adultNames(saved, t);
  const { choices } = tax;
  const claims = (rank(results.all) as HouseholdAssessment[]).filter((a) => a.outcome === 'likely' && TAX_TYPES.has(a.program.type));
  const household = results.situation.household;
  const who: string[] = [];
  if (names.length === 2) {
    if ((household?.children ?? []).some((c) => (c.childcare ?? 0) > 0)) who.push(`${x.whoChild}: ${names[choices.childcareBy] ?? ''}`);
    if ((household?.children?.length ?? 0) + (household?.dependants?.length ?? 0) > 0) who.push(`${x.whoCredits}: ${names[choices.creditsBy] ?? ''}`);
    if ((household?.medicalExpenses ?? 0) > 0) who.push(`${x.whoMedical}: ${names[choices.medicalBy] ?? ''}`);
    if ((household?.donations ?? 0) > 0) who.push(`${x.whoDonations}: ${names[choices.donationsBy] ?? ''}`);
    if (choices.pensionSplit) who.push(x.whoPension(money(choices.pensionSplit.cents, locale, true), names[choices.pensionSplit.from] ?? ''));
  }
  return (
    <section>
      <h2>{x.summary}</h2>
      <p>{x.summaryNote} <button type="button" className="quiet" onClick={() => { window.print(); }}>{t.benefits.print}</button></p>
      <p className="note">{t.notAdvice}</p>
      {names.map((name, i) => {
        const person = saved.people[i];
        const kinds = new Set(person?.others.map((o) => o.kind));
        const slips = [
          ...((person?.pays.length ?? 0) > 0 ? [x.slipJob] : []),
          ...FROM_INCOME.filter(([list]) => list.some((k) => kinds.has(k))).map(([, key]) => x[key]),
          ...(typeof person?.answers['person.eligibleTuitionFees'] === 'number' && person.answers['person.eligibleTuitionFees'] > 0 ? [x.slipSchool] : []),
        ];
        const mine = claimsFor(i, claims, choices, names.length);
        const lines = tax.adults[i]?.lines.filter((l) => /^\d{5}$/.test(l.line) && l.cents !== 0) ?? [];
        return (
          <div className="card" key={i}>
            <h3>{name}</h3>
            {slips.length > 0 ? <><h4>{x.slips}</h4><ul>{slips.map((s) => <li key={s}>{s}</li>)}</ul></> : null}
            <h4>{x.summary}</h4>
            <ul>{mine.map((a) => <li key={a.key}><Link href={`/${locale}/programs/${a.program.id}`}>{a.program.name[locale]}</Link> <span className="hint">{returnLines(a.program).length > 0 ? `${t.benefits.returnLine(returnLines(a.program).length)} ${returnLines(a.program).join(', ')}` : (a.program.claim?.forms[0]?.title[locale] ?? '')}</span>{a.program.claim?.documents[0] ? <><br /><span className="hint">{a.program.claim.documents[0].item[locale]}</span></> : null}</li>)}</ul>
            <details><summary>{x.lines}</summary><p className="hint">{x.lineNote}</p><table className="sum"><tbody>{lines.map((l) => <tr key={l.line}><th scope="row">{t.pay.line} {l.line}</th><td><Cents value={l.cents} /></td></tr>)}</tbody></table></details>
          </div>
        );
      })}
      {who.length > 0 ? <><h3>{x.who}</h3><ul>{who.map((w) => <li key={w}>{w}</li>)}</ul></> : null}
    </section>
  );
}

const LOGS: LogKind[] = ['medical', 'child-care', 'donation', 'moving', 'tuition', 'work', 'business'];
function Log() {
  const { t, locale, saved, update, today } = useStore();
  const x = t.taxes;
  const [kind, setKind] = useState<LogKind>('medical');
  const [cents, setCents] = useState(0);
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [n, setN] = useState(0);
  const totals = LOGS.map((k) => ({ k, cents: saved.log.filter((l) => l.kind === k && l.date.startsWith(today.slice(0, 4))).reduce((a, l) => a + l.cents, 0) })).filter((l) => l.cents > 0);
  return (
    <section>
      <h2>{x.log}</h2>
      <p>{x.logNote}</p>
      <form className="card" onSubmit={(e) => {
        e.preventDefault();
        if (cents === 0) return;
        update((s) => ({ ...s, log: [{ id: newId(), kind, cents, date: date || today, note: note.trim() }, ...s.log] }), t.common.changed);
        setCents(0);
        setNote('');
        setN(n + 1);
      }}>
        <Select label={t.budget.category} value={kind} options={LOGS.map((k) => [k, x.logKinds[k]] as const)} onChange={setKind} />
        <MoneyField key={n} label={t.common.amount} value={cents} onChange={setCents} />
        <DateField label={t.common.date} value={date || today} onChange={setDate} />
        <TextField label={`${x.receipt} (${t.common.optional})`} value={note} onChange={setNote} max={80} />
        <button type="submit">{t.common.add}</button>
      </form>
      {saved.log.length === 0 ? <p className="hint">{x.noLog}</p> : (
        <>
          <table className="sum"><caption>{today.slice(0, 4)}</caption><tbody>{totals.map(({ k, cents: c }) => <tr key={k}><th scope="row">{x.logKinds[k]}</th><td><Cents value={c} /></td></tr>)}</tbody></table>
          <ul className="rows">{saved.log.map((l) => <li key={l.id} className="line"><span>{x.logKinds[l.kind]}<br /><span className="hint">{longDate(l.date, locale)}{l.note ? ` · ${l.note}` : ''}</span></span><Cents value={l.cents} /><button type="button" className="quiet" aria-label={`${t.common.remove}: ${x.logKinds[l.kind]} ${money(l.cents, locale)}`} onClick={() => { update((s) => ({ ...s, log: s.log.filter((y) => y.id !== l.id) }), t.common.removed(x.logKinds[l.kind])); }}>{t.common.remove}</button></li>)}</ul>
        </>
      )}
    </section>
  );
}

function CheckPay() {
  const { t, facts, today } = useStore();
  const x = t.taxes;
  const [pay, setPay] = useState(0);
  const [every, setEvery] = useState<Frequency>('biweekly');
  const [stub, setStub] = useState({ tax: 0, cpp: 0, ei: 0 });
  const table = facts?.tables[today.slice(0, 4)];
  const expected = pay > 0 && table?.ontario ? calculatePay({ province: 'on', periodsPerYear: FREQUENCIES[every], pay }, table.federal, table.ontario) : null;
  const rows: [string, number, number][] = expected ? [
    [x.taxRow, stub.tax, expected.federalTax + (expected.provincialTax ?? 0)], [x.cppRow, stub.cpp, expected.cpp + expected.cpp2], [x.eiRow, stub.ei, expected.ei],
  ] : [];
  const filled = stub.tax + stub.cpp + stub.ei > 0;
  return (
    <section>
      <h2>{x.check}</h2>
      <p>{x.checkNote}</p>
      <div className="grid">
        <MoneyField label={x.grossPay} value={pay} onChange={setPay} />
        <Select label={t.common.howOften} value={every} options={(Object.keys(FREQUENCIES) as Frequency[]).map((f) => [f, t.frequency[f]] as const)} onChange={setEvery} />
        <MoneyField label={x.taxRow} value={stub.tax} onChange={(tax) => { setStub({ ...stub, tax }); }} />
        <MoneyField label={x.cppRow} value={stub.cpp} onChange={(cpp) => { setStub({ ...stub, cpp }); }} />
        <MoneyField label={x.eiRow} value={stub.ei} onChange={(ei) => { setStub({ ...stub, ei }); }} />
      </div>
      {expected ? (
        <div role="status">
          <Scroll label={x.check}><table><thead><tr><td /><th scope="col">{x.taken}</th><th scope="col">{x.expected}</th><th scope="col">{x.difference}</th></tr></thead><tbody>{rows.map(([label, got, want]) => <tr key={label}><th scope="row">{label}</th><td><Cents value={got} /></td><td><Cents value={want} /></td><td>{filled ? <Cents value={got - want} /> : null}</td></tr>)}</tbody></table></Scroll>
          {filled ? <p className="note">{rows.every(([, got, want]) => Math.abs(got - want) <= 200) ? x.close : x.off} {x.less}</p> : null}
        </div>
      ) : null}
    </section>
  );
}

const ROOMS = ['tfsa', 'rrsp', 'fhsa', 'resp'] as const;
const GRANTS = new Set(['canada-education-savings-grant', 'canada-learning-bond']);
function Room() {
  const { t, locale, saved, update } = useStore();
  const results = useResults();
  const x = t.taxes;
  const names = adultNames(saved, t);
  const people = (plan: RoomPlan): [string, string][] => (plan === 'resp' && saved.kids.length > 0 ? saved.kids.map((k, i) => [`c${k.id}`, kidName(saved, i, t)]) : names.map((n, i) => [`a${String(i)}`, n]));
  const change = (id: string, next: Partial<RoomRow>): void => { update((s) => ({ ...s, room: patch(s.room, id, next) })); };
  const grants = (results?.all ?? []).filter((a) => a.subject.child !== undefined && GRANTS.has(a.program.id) && (a.outcome === 'likely' || a.outcome === 'needs-info') && !a.receiving);
  return (
    <section>
      <h2>{x.room}</h2>
      <p>{x.roomNote}</p>
      <ul className="cards">
        {saved.room.map((r) => {
          const left = r.roomCents - r.addedCents;
          return (
            <li key={r.id} className="card">
              <Select label={x.plan} value={r.plan} options={ROOMS.map((k) => [k, x.plansNames[k]] as const)} onChange={(plan) => { change(r.id, { plan, whose: people(plan)[0]?.[0] ?? 'a0' }); }} />
              {people(r.plan).length > 1 ? <Select label={x.roomWhose} value={r.whose} options={people(r.plan)} onChange={(whose) => { change(r.id, { whose }); }} /> : null}
              <MoneyField label={x.roomLeft} value={r.roomCents} onChange={(roomCents) => { change(r.id, { roomCents }); }} />
              <MoneyField label={x.added} value={r.addedCents} onChange={(addedCents) => { change(r.id, { addedCents }); }} />
              {r.addedCents > 0 || r.roomCents > 0 ? <p role="status" className={left < 0 ? 'note warn' : 'note'}>{left < 0 ? x.over(money(-left, locale)) : <>{x.roomAfter}: <strong><Cents value={left} /></strong></>}</p> : null}
              <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, room: s.room.filter((y) => y.id !== r.id) }), t.common.removed(x.plansNames[r.plan])); }}>{t.common.remove}</button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="second" onClick={() => { update((s) => ({ ...s, room: [...s.room, { id: newId(), plan: 'tfsa', whose: 'a0', roomCents: 0, addedCents: 0 }] })); }}>{x.roomAdd}</button>
      {grants.length > 0 ? (
        <>
          <h3>{x.schoolGrants}</h3>
          <p className="hint">{x.schoolNote}</p>
          <ul className="rows">{grants.map((a) => <li key={a.key}><Link href={`/${locale}/programs/${a.program.id}`}>{a.program.name[locale]}</Link> ({kidName(saved, a.subject.child ?? 0, t)})<br /><span className="hint">{t.outcome[a.outcome]}. {amountText(a, locale, t)}</span></li>)}</ul>
        </>
      ) : null}
      <h3>{x.work}</h3>
      <ul>{x.workItems.map((w) => <li key={w}>{w}</li>)}</ul>
    </section>
  );
}
