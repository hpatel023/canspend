'use client';
import { type Flow, addDays, growth, levelPayment, project, studentWeeks } from '@charles/budget';
import { ageOn } from '@charles/eligibility';
import { useState } from 'react';
import { longDate, money } from '../lib/format.ts';
import { LINKS } from '../lib/links.ts';
import { kidName, newId, patch } from '../lib/people.ts';
import type { SchoolChoice, SchoolMoney } from '../lib/saved.ts';
import { schoolCost } from '../lib/school.ts';
import { useStore } from './store.tsx';
import { Cents, DateField, MoneyField, NumberField, Out, TextField } from './ui.tsx';

const COSTS = ['tuitionCents', 'housingCents', 'foodCents', 'booksCents', 'travelCents'] as const;

/** Saving for a child's education, comparing choices, making money last, and repaying. */
export function School() {
  const { t, locale } = useStore();
  const x = t.school;
  return (
    <section>
      <Saving />
      <Choices />
      <Weekly />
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
