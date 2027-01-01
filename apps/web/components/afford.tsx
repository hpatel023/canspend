'use client';
import { affordable } from '@charles/budget';
import { useState } from 'react';
import { percent } from '../lib/format.ts';
import { RateField, Rules, attempt } from './plan-fields.tsx';
import { useResults, useStore } from './store.tsx';
import { Cents, Check, MoneyField, NumberField } from './ui.tsx';

/** The highest home price that passes the lending rules. Nothing typed here is saved. */
export function Afford() {
  const { t, locale, facts } = useStore();
  const results = useResults();
  const a = t.plans.afford;
  const [f, setF] = useState<{ income: number | null; down: number; debts: number; tax: number; heat: number; condo: number; rate: string; years: number | undefined; first: boolean }>({ income: null, down: 5_000_000, debts: 0, tax: 35_000, heat: 15_000, condo: 0, rate: '0.05', years: 25, first: false });
  const set = (change: Partial<typeof f>): void => { setF({ ...f, ...change }); };
  // The household's pay from the first answers, until another income is typed. An example stands in when there is none.
  const pay = results?.profile.adults.reduce((total, x) => total + (x.income?.selfEmployment ?? 0) + (x.income?.jobs ?? []).reduce((sum, j) => sum + j.pay, 0), 0) ?? 0;
  const income = f.income ?? (pay > 0 ? pay : 10_000_000);
  if (!facts) return null;
  const rules = facts.planning.mortgage;
  const { years } = f;
  const good = years !== undefined && years >= 1 && years <= 40;
  const found = good ? attempt(() => affordable({ incomeCents: income, downCents: f.down, debtsCents: f.debts, taxCents: f.tax, heatCents: f.heat, condoCents: f.condo, yearlyRate: f.rate, years, firstOrNew: f.first }, rules)) : null;
  return (
    <>
      <h2>{a.title}</h2>
      <p className="hint">{a.intro}</p>
      <div className="grid">
        <MoneyField key={results ? 'ready' : 'waiting'} label={a.income} value={income} onChange={(next) => { set({ income: next }); }} />
        <MoneyField label={a.down} value={f.down} onChange={(down) => { set({ down }); }} />
        <MoneyField label={a.debts} hint={a.debtsHint} value={f.debts} onChange={(debts) => { set({ debts }); }} />
        <MoneyField label={a.tax} value={f.tax} onChange={(tax) => { set({ tax }); }} />
        <MoneyField label={a.heat} value={f.heat} onChange={(heat) => { set({ heat }); }} />
        <MoneyField label={a.condo} value={f.condo} onChange={(condo) => { set({ condo }); }} />
        <RateField label={a.rate} value={f.rate} onChange={(rate) => { set({ rate }); }} />
        <NumberField label={a.years} value={f.years} onChange={(next) => { set({ years: next }); }} />
      </div>
      <Check label={a.first} checked={f.first} onChange={(first) => { set({ first }); }} />
      {found && found.priceCents > 0 ? (
        <div className="card" role="status">
          <p>{a.price}</p>
          <p className="big" data-total="afford"><Cents value={found.priceCents} whole /></p>
          <p>{a.limits[found.limit]}</p>
          <table className="sum"><tbody>
            <tr><th scope="row">{a.loan}</th><td><Cents value={found.loanCents} whole /></td></tr>
            {found.premiumCents > 0 ? <tr><th scope="row">{a.premium}</th><td><Cents value={found.premiumCents} whole /></td></tr> : null}
            <tr><th scope="row">{a.payment}</th><td><Cents value={found.paymentCents} /></td></tr>
            <tr><th scope="row">{a.month}</th><td><Cents value={found.paymentCents + f.tax + f.heat + f.condo} /></td></tr>
            <tr><th scope="row">{a.test(percent(found.testRate, locale))}</th><td><Cents value={found.testPaymentCents} /></td></tr>
          </tbody></table>
          {found.years < (years ?? 0) && found.loanCents > 0 ? <p className="note">{a.shorter(found.years)}</p> : null}
        </div>
      ) : <p className="note warn" role="status">{good ? a.none : t.plans.home.bad}</p>}
      <p className="hint">{a.note(percent(rules.housingShare, locale), percent(rules.debtShare, locale))}</p>
      <Rules group="mortgage" />
    </>
  );
}
