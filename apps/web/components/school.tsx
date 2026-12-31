'use client';
import { type Flow, addDays, growth, levelPayment, project, studentWeeks } from '@charles/budget';
import { ageOn } from '@charles/eligibility';
import { tuitionPlan } from '@charles/tax-engine';
import Link from 'next/link';
import { useState } from 'react';
import { longDate, money } from '../lib/format.ts';
import { LINKS } from '../lib/links.ts';
import { kidName, newId, patch } from '../lib/people.ts';
import { AWARD_KINDS, AWARD_STATUSES, type Award, type SchoolChoice, type SchoolMoney } from '../lib/saved.ts';
import { awardsWon, daysLeft, schoolCost, sortAwards } from '../lib/school.ts';
import { useStore } from './store.tsx';
import { Cents, Check, DateField, MoneyField, NumberField, Out, Select, TextField } from './ui.tsx';

const COSTS = ['tuitionCents', 'housingCents', 'foodCents', 'booksCents', 'travelCents'] as const;

/** Saving for a child's education, comparing choices, making money last, and repaying. */
export function School() {
  const { t, locale } = useStore();
  const x = t.school;
  return (
    <section>
      <Saving />
      <Choices />
      <Awards />
      <Weekly />
      <Tuition />
      <h2>{x.aid}</h2>
      <ul>{x.aidNotes.map((n) => <li key={n}>{n}</li>)}</ul>
      <p><Out href={LINKS.studentAid[locale]}>{x.aidLink}</Out><br /><Out href={LINKS.repay[locale]}>{x.repayLink}</Out></p>
    </section>
  );
}

function Saving() {
  const { t, locale, saved, today } = useStore();
  const x = t.school;
  const [plans, setPlans] = useState<Record<string, { now: number; monthly: number }>>({});
  const kids = saved.kids.map((k, i) => ({ k, name: kidName(saved, i, t), age: k.birthDate ? ageOn(k.birthDate, today) : 99 })).filter(({ age }) => age < 18);
  if (kids.length === 0) return null;
  return (
    <>
      <h2>{x.saving}</h2>
      <p className="hint">{x.savingNote}</p>
      <ul className="cards">{kids.map(({ k, name, age }) => {
        const p = plans[k.id] ?? { now: 0, monthly: 0 };
        const last = p.now + p.monthly > 0 ? project({ nowCents: p.now, monthlyCents: p.monthly, years: 18 - age, growthLow: '0.02', growthHigh: '0.05', inflation: '0.02' }).at(-1) : undefined;
        const turns15 = Number(k.birthDate.slice(0, 4)) + 15;
        const set = (change: Partial<typeof p>): void => { setPlans({ ...plans, [k.id]: { ...p, ...change } }); };
        return (
          <li key={k.id} className="card">
            <h3>{name}</h3>
            {/* The rule is met by the end of the year the child turns 15. */}
            {age >= 12 && Number(today.slice(0, 4)) <= turns15 ? <p className="note warn">{x.fifteen(longDate(`${String(turns15)}-12-31`, locale))} <Out href={LINKS.educationSavings[locale]}>{x.fifteenLink}</Out></p> : null}
            <MoneyField label={x.now} value={p.now} onChange={(now) => { set({ now }); }} />
            <MoneyField label={x.monthly} value={p.monthly} onChange={(monthly) => { set({ monthly }); }} />
            {last ? <p role="status">{x.at18}: {t.plans.future.between} <strong>{money(last.lowCents, locale, true)}</strong> {t.plans.future.and} <strong>{money(last.highCents, locale, true)}</strong></p> : null}
          </li>
        );
      })}</ul>
      <p className="hint">{x.growthNote}</p>
    </>
  );
}

function Choices() {
  const { t, saved, update } = useStore();
  const x = t.school;
  const change = (id: string, next: Partial<SchoolChoice>): void => { update((s) => ({ ...s, schools: patch(s.schools, id, next) })); };
  return (
    <>
      <h2>{t.ready.school}</h2>
      <p>{x.compareNote}</p>
      <ul className="cards">{saved.schools.map((c) => {
        const { fullCents, leftCents } = schoolCost(c);
        return (
          <li key={c.id} className="card">
            <TextField label={t.common.name} value={c.name} onChange={(name) => { change(c.id, { name }); }} />
            {COSTS.map((k) => <MoneyField key={k} label={x.costs[k]} value={c[k]} onChange={(cents) => { change(c.id, { [k]: cents }); }} />)}
            <MoneyField label={x.grants} value={c.grantsCents} onChange={(grantsCents) => { change(c.id, { grantsCents }); }} />
            <MoneyField label={x.earned} value={c.earnedCents} onChange={(earnedCents) => { change(c.id, { earnedCents }); }} />
            <NumberField label={t.ready.length} value={c.years} onChange={(years) => { change(c.id, { years: Math.min(12, years ?? 0) }); }} />
            <table className="sum"><tbody>
              <tr><th scope="row">{x.full}</th><td><Cents value={fullCents} whole /></td></tr>
              <tr><th scope="row">{x.debt}</th><td><Cents value={leftCents} whole /></td></tr>
              {leftCents > 0 ? <tr><th scope="row">{x.payment}</th><td><Cents value={levelPayment(leftCents, growth('0', 12, 12), 120)} whole /></td></tr> : null}
            </tbody></table>
            <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, schools: s.schools.filter((y) => y.id !== c.id) }), t.common.removed(c.name)); }}>{t.common.remove}</button>
          </li>
        );
      })}</ul>
      <button type="button" className="second" onClick={() => { update((s) => ({ ...s, schools: [...s.schools, { id: newId(), name: t.ready.option(s.schools.length + 1), tuitionCents: 0, housingCents: 0, foodCents: 0, booksCents: 0, travelCents: 0, grantsCents: 0, earnedCents: 0, years: 4 }] })); }}>{x.addChoice}</button>
      <p className="hint">{t.ready.loanNote} {x.paymentNote}</p>
    </>
  );
}

/** Send unused tuition to a supporter now, or keep it. Nothing typed here is saved. */
function Tuition() {
  const { t, locale, facts, today } = useStore();
  const x = t.school.tuition;
  const [v, setV] = useState({ fees: 0, student: 0, supporter: 0 });
  const table = facts?.tables[today.slice(0, 4)]?.federal;
  if (!table) return null;
  const worker = (pay: number) => ({ birthDate: `${String(Number(today.slice(0, 4)) - 30)}-01-01`, jobs: [{ province: 'on' as const, pay }] });
  const plan = v.fees > 10_000 ? tuitionPlan(worker(v.student), v.fees, worker(v.supporter), table) : null;
  return (
    <>
      <h2>{x.title}</h2>
      <p>{x.note}</p>
      <div className="grid">
        <MoneyField label={x.fees} value={v.fees} onChange={(fees) => { setV({ ...v, fees }); }} />
        <MoneyField label={x.student} value={v.student} onChange={(student) => { setV({ ...v, student }); }} />
        <MoneyField label={x.supporter} value={v.supporter} onChange={(supporter) => { setV({ ...v, supporter }); }} />
      </div>
      {plan ? (
        <div role="status" className="note">
          <table className="sum"><tbody>
            <tr><th scope="row">{x.used}</th><td><Cents value={plan.usedCents} whole /></td></tr>
            <tr><th scope="row">{x.send}</th><td><Cents value={plan.sendCents} whole /></td></tr>
            <tr><th scope="row">{x.saves}</th><td><Cents value={plan.sendSavesCents} whole /></td></tr>
            <tr><th scope="row">{x.keep}</th><td><Cents value={plan.keptSavesCents} whole /></td></tr>
          </tbody></table>
          <p>{plan.keptCents === 0 ? x.none : plan.sendCents === 0 ? x.wait : x.choice}</p>
        </div>
      ) : null}
      <p className="hint">{x.limits} <Link href={`/${locale}/programs/tuition-tax-credit`}>{x.link}</Link></p>
    </>
  );
}

function Awards() {
  const { t, locale, saved, update, today } = useStore();
  const x = t.school.awards;
  // The order is fixed when the page opens, so a card does not jump away while someone types a date.
  const [order] = useState(() => sortAwards(saved.awards).map((a) => a.id));
  const rows = [...saved.awards].sort((a, b) => (order.indexOf(a.id) + 1 || 999) - (order.indexOf(b.id) + 1 || 999));
  const change = (id: string, next: Partial<Award>): void => { update((s) => ({ ...s, awards: patch(s.awards, id, next) })); };
  const won = awardsWon(saved.awards);
  return (
    <>
      <h2>{x.title}</h2>
      <p>{x.note}</p>
      <ul className="cards">{rows.map((a) => {
        const days = daysLeft(a, today);
        return (
          <li key={a.id} className="card">
            {days === null ? null : <p className={days <= 14 ? 'note warn' : 'note'}>{days < 0 ? x.passed : days === 0 ? x.today : x.days(days, longDate(a.due, locale))}</p>}
            <TextField label={t.common.name} value={a.name} onChange={(name) => { change(a.id, { name }); }} />
            <Select label={x.kind} value={a.kind} options={AWARD_KINDS.map((k) => [k, x.kinds[k]] as const)} onChange={(kind) => { change(a.id, { kind }); }} />
            <DateField label={x.due} value={a.due} onChange={(due) => { change(a.id, { due }); }} />
            {a.kind === 'award' ? <MoneyField label={t.common.amount} value={a.cents} onChange={(cents) => { change(a.id, { cents }); }} /> : null}
            <TextField label={x.papers} hint={x.papersHint} max={200} value={a.papers} onChange={(papers) => { change(a.id, { papers }); }} />
            <Select label={x.status} value={a.status} options={AWARD_STATUSES.map((k) => [k, x.statuses[k]] as const)} onChange={(status) => { change(a.id, { status }); }} />
            {a.kind === 'award' ? <Check label={x.fee} checked={a.asksFee} onChange={(asksFee) => { change(a.id, { asksFee }); }} /> : null}
            {a.kind === 'award' && a.asksFee ? <p role="status" className="note warn">{x.feeWarning}</p> : null}
            <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, awards: s.awards.filter((y) => y.id !== a.id) }), t.common.removed(a.name)); }}>{t.common.remove}</button>
          </li>
        );
      })}</ul>
      {won > 0 ? <p role="status">{x.won}: <strong><Cents value={won} /></strong></p> : null}
      <button type="button" className="second" onClick={() => { update((s) => ({ ...s, awards: [...s.awards, { id: newId(), name: x.newName, kind: 'award', due: '', cents: 0, status: 'to-do', papers: '', asksFee: false }] })); }}>{x.add}</button>
    </>
  );
}

function Weekly() {
  const { t, locale, saved, update, today } = useStore();
  const x = t.school;
  const y = saved.schoolYear;
  const set = (next: Partial<typeof y>): void => { update((s) => ({ ...s, schoolYear: { ...s.schoolYear, ...next } })); };
  const row = (id: string, next: Partial<SchoolMoney>): void => { set({ money: patch(y.money, id, next) }); };
  const ready = y.end > today && y.end <= addDays(today, 730);
  const flows: Flow[] = [
    ...y.money.filter((m) => m.date !== '' && m.cents > 0).map((m): Flow => ({ name: m.name, cents: m.cents, every: 'once', start: m.date })),
    ...(y.billsCents > 0 ? [{ name: x.bills, cents: -y.billsCents, every: 'monthly' as const, start: addDays(today, 1) }] : []),
  ];
  const plan = ready ? studentWeeks(y.haveCents, flows, today, y.end, y.weekCents) : null;
  return (
    <>
      <h2>{t.ready.weekly}</h2>
      <p>{x.weeklyNote}</p>
      <div className="grid">
        <DateField label={x.end} value={y.end} onChange={(end) => { set({ end }); }} />
        <MoneyField label={x.have} value={y.haveCents} onChange={(haveCents) => { set({ haveCents }); }} />
        <MoneyField label={x.bills} value={y.billsCents} onChange={(billsCents) => { set({ billsCents }); }} />
        <MoneyField label={x.week} value={y.weekCents} onChange={(weekCents) => { set({ weekCents }); }} />
      </div>
      <ul className="cards">{y.money.map((m) => (
        <li key={m.id} className="card">
          <TextField label={t.common.name} value={m.name} onChange={(name) => { row(m.id, { name }); }} />
          <MoneyField label={t.common.amount} value={m.cents} onChange={(cents) => { row(m.id, { cents }); }} />
          <DateField label={x.arrives} value={m.date} onChange={(date) => { row(m.id, { date }); }} />
          <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, schoolYear: { ...s.schoolYear, money: s.schoolYear.money.filter((z) => z.id !== m.id) } }), t.common.removed(m.name)); }}>{t.common.remove}</button>
        </li>
      ))}</ul>
      <button type="button" className="second" onClick={() => { set({ money: [...y.money, { id: newId(), name: x.moneyName, cents: 0, date: '' }] }); }}>{x.addMoney}</button>
      {plan ? (
        <div role="status" className={plan.shortCents > 0 || plan.runsOut !== null ? 'note warn' : 'note'}>
          <p>{t.ready.safe}: <strong><Cents value={plan.weeklyCents} /></strong></p>
          {plan.shortCents > 0 ? <p>{x.short(money(plan.shortCents, locale))}</p> : plan.runsOut !== null ? <p>{x.runsOut(longDate(plan.runsOut, locale))}</p> : null}
        </div>
      ) : null}
    </>
  );
}
