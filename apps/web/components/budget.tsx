'use client';
import { FREQUENCIES, type Frequency, type Goal, type Item, type Owner, monthly, startingSplit, summarize } from '@charles/budget';
import { householdTotal } from '@charles/eligibility';
import { useState } from 'react';
import { longDate, money } from '../lib/format.ts';
import { adultNames, newId, patch } from '../lib/people.ts';
import { budgetMoney, kept, receivedBenefits } from '../lib/results.ts';
import { type Saved, isCouple } from '../lib/saved.ts';
import { CheckIn } from './checkin.tsx';
import { HiddenRows, RowTools } from './rows.tsx';
import { useResults, useStore } from './store.tsx';
import { Cents, DateField, Gate, MoneyField, NumberField, PageHead, Radios, Scroll, Select, TextField } from './ui.tsx';
import { WhatIf } from './whatif.tsx';

const SPENDING = ['housing', 'utilities', 'groceries', 'transport', 'phone-internet', 'insurance', 'health', 'children', 'debt', 'subscriptions', 'fitness', 'eating-out', 'fun', 'clothing', 'gifts', 'travel', 'pets', 'bank-fees', 'school', 'tax', 'other'];
const EARNING = ['pay', 'benefits', 'other-income', 'other'];

export function Budget() {
  return (
    <>
      <PageHead page="budget" />
      <Gate><Month /></Gate>
    </>
  );
}

function Month() {
  const { t, locale, saved, update, today } = useStore();
  const b = t.budget;
  const adults = isCouple(saved) ? 2 : 1;
  const names = adultNames(saved, t);
  const s = summarize(saved.items, saved.goals, adults, saved.split, today);
  const results = useResults();
  const unclaimed = results ? householdTotal(results.all) : null;
  const hidden = saved.items.filter((i) => i.hidden);
  const costs = SPENDING.map((id) => ({ id, cents: saved.items.filter((i) => i.kind === 'expense' && !i.hidden && i.category === id).reduce((n, i) => n + monthly(i.cents, i.every), 0) }))
    .filter((c) => c.cents > 0).sort((x, y) => y.cents - x.cents).slice(0, 5);
  const most = costs[0]?.cents ?? 0;
  return (
    <>
      {saved.items.length === 0 ? <Suggest /> : null}
      <section className="card month">
        <div>
        <p className="hint">{s.leftCents < 0 ? b.short : b.left}</p>
        <p className={s.leftCents < 0 ? 'big lead short-by' : 'big lead'}><span data-total="left"><Cents value={Math.abs(s.leftCents)} /></span> <small>{t.common.month}</small></p>
        <table className="sum">
          <tbody>
            <tr><th scope="row">{b.income}</th><td data-total="income"><Cents value={s.incomeCents} /></td></tr>
            <tr><th scope="row">{b.spending}</th><td data-total="expense"><Cents value={-s.expenseCents} /></td></tr>
            <tr><th scope="row">{b.goals}</th><td data-total="goals"><Cents value={-s.goalCents} /></td></tr>
          </tbody>
        </table>
        {s.leftCents < 0 && s.goalCents > 0 ? <p className="note warn">{b.shortGoals}</p> : null}
        </div>
        {costs.length > 1 ? (
          <div>
            <h2>{b.biggest}</h2>
            <ul className="costs">
              {costs.map((c) => <li key={c.id}><span>{b.categories[c.id]}</span><Cents value={c.cents} whole /><span className="bar" style={{ width: `${String(Math.round((c.cents / most) * 100))}%` }} /></li>)}
            </ul>
          </div>
        ) : null}
      </section>
      {adults === 2 && saved.items.length > 0 ? (
        <details className="card">
          <summary><h2>{b.split}</h2></summary>
          <Radios legend={<span className="hidden">{b.split}</span>} value={saved.split.by} options={[['equal', b.splits.equal], ['income', b.splits.income], ['custom', b.splits.custom]]} onChange={(by) => { update((x) => ({ ...x, split: by === 'custom' ? { by, firstShare: 50 } : { by } })); }} />
          {saved.split.by === 'custom' ? <NumberField label={b.firstShare(names[0] ?? '')} value={saved.split.firstShare} onChange={(v) => { update((x) => ({ ...x, split: { by: 'custom', firstShare: Math.min(100, v ?? 0) } })); }} /> : null}
          <Scroll label={b.people}>
            <table>
              <thead><tr><th scope="col">{b.people}</th><th scope="col">{b.income}</th><th scope="col">{b.own}</th><th scope="col">{b.pays}</th><th scope="col">{b.goals}</th><th scope="col">{b.keeps}</th></tr></thead>
              <tbody>{s.people.map((p, i) => <tr key={i}><th scope="row">{names[i]}</th><td><Cents value={p.incomeCents} whole /></td><td><Cents value={p.ownCents} whole /></td><td><Cents value={p.sharedCents} whole /></td><td><Cents value={p.goalCents} whole /></td><td><Cents value={p.leftCents} whole /></td></tr>)}</tbody>
            </table>
          </Scroll>
        </details>
      ) : null}

      <div className="two">
        <div><Items kind="income" title={b.income} /><Goals /></div>
        <Items kind="expense" title={b.spending} />
      </div>
      {hidden.length > 0 ? (
        <details>
          <summary>{b.hidden} ({String(hidden.length)})</summary>
          <ul className="rows">{hidden.map((i) => <li key={i.id}>{i.name} <Cents value={monthly(i.cents, i.every)} /> <button type="button" className="quiet" onClick={() => { update((x) => ({ ...x, items: patch(x.items, i.id, { hidden: false }) }), t.common.changed); }}>{b.show}</button></li>)}</ul>
        </details>
      ) : null}
      {unclaimed && unclaimed.counted.length > 0 ? (
        <section className="note">
          <h2>{b.pending}</h2>
          <p>{b.pendingNote}</p>
          <p><strong>{unclaimed.minCents === unclaimed.maxCents ? '' : `${t.overview.upTo} `}{money(unclaimed.maxCents, locale, true)}</strong> {t.overview.inYear}</p>
          {unclaimed.onceMaxCents > 0 ? <p>{t.overview.once(money(unclaimed.onceMaxCents, locale, true))}</p> : null}
        </section>
      ) : null}
      {saved.items.length > 0 ? <CheckIn /> : null}
      <WhatIf />
    </>
  );
}

function Suggest() {
  const { t, locale, saved, update, facts, today } = useStore();
  const results = useResults();
  const [rent, setRent] = useState(0);
  const b = t.budget;
  const tax = results?.situation.tax;
  if (!results || !tax || !facts) return null;
  const names = adultNames(saved, t);
  const build = (): Saved['items'] => {
    const row = (kind: Item['kind'], category: string, name: string, cents: number, owner: Owner, every: Frequency = 'monthly'): Item => ({ id: newId(), kind, category, name, cents, every, owner });
    const items: Item[] = [];
    names.forEach((name, i) => {
      const owner = i as 0 | 1;
      const person = saved.people[i];
      const result = tax.adults[i];
      if (!person || !result) return;
      const label = (category: string): string => (names.length > 1 ? `${b.categories[category] ?? ''}: ${name}` : (b.categories[category] ?? ''));
      const money = budgetMoney(person, result, facts.tables, today);
      for (const job of money.jobs) items.push(row('income', 'pay', label('pay'), job.cents, owner, job.every));
      items.push(row('income', 'other-income', label('other-income'), Math.floor(money.otherYearly / 12), owner));
      items.push(row('expense', 'tax', label('tax'), Math.ceil(money.taxYearly / 12), owner));
    });
    for (const r of receivedBenefits(results.all)) items.push(row('income', 'benefits', facts.programs.find((p) => p.id === r.id)?.name[locale] ?? r.id, Math.floor(r.yearly / 12), names.length > 1 ? 'shared' : 0));
    const owner: Owner = names.length > 1 ? 'shared' : 0;
    const income = Math.max(0, items.reduce((n, i) => n + (i.kind === 'income' ? 1 : -1) * monthly(i.cents, i.every), 0));
    if (rent > 0) items.push(row('expense', 'housing', b.categories.housing ?? '', rent, owner));
    const { everyday, fun } = startingSplit(income, rent);
    const parts: [string, number][] = saved.kids.length > 0
      ? [['groceries', 35], ['transport', 20], ['children', 15], ['utilities', 12], ['phone-internet', 8], ['insurance', 10]]
      : [['groceries', 40], ['transport', 24], ['utilities', 14], ['phone-internet', 10], ['insurance', 12]];
    // Whole dollars, so the list is easy to edit.
    for (const [category, share] of parts) items.push(row('expense', category, b.categories[category] ?? '', Math.floor((everyday * share) / 10000) * 100, owner));
    items.push(row('expense', 'fun', b.categories.fun ?? '', Math.floor(fun / 100) * 100, owner));
    return items.filter((i) => i.cents > 0);
  };
  return (
    <section className="card">
      <h2>{b.suggest.title}</h2>
      <p>{b.startNote}</p>
      <p className="hint">{b.suggest.note}</p>
      {kept(tax, null).complete ? null : <p className="note">{t.overview.noProvince}</p>}
      <MoneyField label={b.startFixed} value={rent} onChange={setRent} />
      <button type="button" onClick={() => { update((s) => ({ ...s, items: build() }), t.common.changed); }}>{b.start}</button>
    </section>
  );
}

const owners = (names: string[], shared: string): readonly (readonly [string, string])[] => [['0', names[0] ?? ''], ['1', names[1] ?? ''], ['shared', shared]];
const toOwner = (v: string): Owner => (v === 'shared' ? 'shared' : v === '1' ? 1 : 0);

function Items({ kind, title }: { kind: Item['kind']; title: string }) {
  const { t, saved, update } = useStore();
  const b = t.budget;
  const [editing, setEditing] = useState<string | null>(null);
  const names = adultNames(saved, t);
  const list = saved.items.filter((i) => i.kind === kind && !i.hidden);
  const change = (id: string, next: Partial<Item>): void => { update((s) => ({ ...s, items: patch(s.items, id, next) })); };
  const act = (id: string, next: Partial<Item>): void => { update((s) => ({ ...s, items: patch(s.items, id, next) }), t.common.changed); };
  return (
    <section data-kind={kind}>
      <h2>{title}</h2>
      {list.length === 0 ? <p className="hint">{b.empty}</p> : null}
      <ul className="rows">
        {list.map((i, at) => (
          <li key={i.id} className={i.paused ? 'paused' : undefined}>
            <div className="line">
              <span><strong>{i.name}</strong><br /><span className="hint">{b.categories[i.category] ?? i.category}{names.length > 1 ? ` · ${i.owner === 'shared' ? t.common.shared : (names[i.owner] ?? '')}` : ''}{i.paused ? ` · ${b.paused}` : ''}</span></span>
              <Cents value={monthly(i.cents, i.every)} />
              <button type="button" className="quiet" aria-expanded={editing === i.id} aria-label={`${t.common.edit}: ${i.name}`} onClick={() => { setEditing(editing === i.id ? null : i.id); }}>{t.common.edit}</button>
            </div>
            {editing === i.id ? (
              <div className="group">
                <TextField label={t.common.name} value={i.name} onChange={(name) => { change(i.id, { name }); }} />
                <MoneyField label={t.common.amount} value={i.cents} onChange={(cents) => { change(i.id, { cents }); }} />
                <Select label={t.common.howOften} value={i.every} options={(Object.keys(FREQUENCIES) as Frequency[]).map((f) => [f, t.frequency[f]] as const)} onChange={(every) => { change(i.id, { every }); }} />
                <Select label={b.category} value={i.category} options={(kind === 'income' ? EARNING : SPENDING).map((c) => [c, b.categories[c] ?? c] as const)} onChange={(category) => { change(i.id, { category }); }} />
                {names.length > 1 ? <Select label={b.whose} value={String(i.owner)} options={owners(names, t.common.shared)} onChange={(v) => { change(i.id, { owner: toOwner(v) }); }} /> : null}
                <DateField label={`${b.nextDate} (${t.common.optional})`} hint={b.nextDateNote} value={i.nextDate ?? ''} onChange={(nextDate) => { update((s) => ({ ...s, items: s.items.map((x) => { if (x.id !== i.id) return x; if (nextDate !== '') return { ...x, nextDate }; const rest = { ...x }; delete rest.nextDate; return rest; }) })); }} />
                {i.category === 'other' ? <p className="note">{b.unlisted}</p> : null}
                <div className="actions">
                  <button type="button" onClick={() => { setEditing(null); }}>{t.common.done}</button>
                  <button type="button" className="quiet" onClick={() => { act(i.id, { paused: !i.paused }); }}>{i.paused ? b.resume : b.pause}</button>
                  <button type="button" className="quiet" onClick={() => { act(i.id, { hidden: true }); }}>{b.hide}</button>
                  {at > 0 ? <button type="button" className="quiet" onClick={() => {
                    const above = list[at - 1];
                    update((s) => {
                      const items = s.items.filter((x) => x.id !== i.id);
                      items.splice(items.findIndex((x) => x.id === above?.id), 0, i);
                      return { ...s, items };
                    }, t.common.changed);
                  }}>{b.up}</button> : null}
                  <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, items: s.items.filter((x) => x.id !== i.id) }), t.common.removed(i.name)); }}>{t.common.remove}</button>
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <button type="button" className="second" onClick={() => {
        const id = newId();
        const name = kind === 'income' ? b.addIncome : b.addExpense;
        update((s) => ({ ...s, items: [...s.items, { id, kind, name: name.replace(/^(Add|Ajouter) (une? )?/, '').replace(/^./, (c) => c.toUpperCase()), category: 'other', cents: 0, every: 'monthly', owner: names.length > 1 ? 'shared' : 0 }] }));
        setEditing(id);
      }}>{kind === 'income' ? b.addIncome : b.addExpense}</button>
    </section>
  );
}

function Goals() {
  const { t, locale, saved, update, today } = useStore();
  const b = t.budget;
  const [editing, setEditing] = useState<string | null>(null);
  const names = adultNames(saved, t);
  const plan = summarize(saved.items, saved.goals, isCouple(saved) ? 2 : 1, saved.split, today);
  const change = (id: string, next: Partial<Goal>): void => { update((s) => ({ ...s, goals: patch(s.goals, id, next) })); };
  const add = (name: string, targetCents: number): void => {
    const id = newId();
    update((s) => ({ ...s, goals: [...s.goals, { id, name, targetCents, savedCents: 0, owner: names.length > 1 ? 'shared' : 0 }] }));
    setEditing(id);
  };
  return (
    <section data-kind="goals">
      <h2>{b.goals}</h2>
      <ul className="rows">
        {saved.goals.filter((g) => !g.hidden).map((g) => {
          const p = plan.goals.find((x) => x.goal.id === g.id);
          return (
            <li key={g.id} className={g.paused ? 'paused' : undefined}>
              <div className="line">
                <span><strong>{g.name}</strong><br /><span className="hint">{money(g.savedCents, locale)} / {money(g.targetCents, locale)}{g.date ? ` · ${longDate(g.date, locale)}` : ''}{g.paused ? ` · ${b.paused}` : ''}</span></span>
                <span>{p?.done && g.targetCents > 0 ? b.reached : <><Cents value={p?.monthlyCents ?? 0} /><br /><span className="hint">{t.common.month}</span></>}</span>
                <button type="button" className="quiet" aria-expanded={editing === g.id} aria-label={`${t.common.edit}: ${g.name}`} onClick={() => { setEditing(editing === g.id ? null : g.id); }}>{t.common.edit}</button>
              </div>
              {g.targetCents > 0 ? <progress value={Math.min(g.savedCents, g.targetCents)} max={g.targetCents} aria-label={g.name} /> : null}
              {p?.overdue ? <p className="note warn">{b.late}</p> : null}
              {editing === g.id ? (
                <div className="group">
                  <TextField label={t.common.name} value={g.name} onChange={(name) => { change(g.id, { name }); }} />
                  <MoneyField label={b.target} value={g.targetCents} onChange={(targetCents) => { change(g.id, { targetCents }); }} />
                  <MoneyField label={b.saved} value={g.savedCents} onChange={(savedCents) => { change(g.id, { savedCents }); }} />
                  <DateField label={`${b.by} (${t.common.optional})`} value={g.date ?? ''} onChange={(date) => { update((s) => ({ ...s, goals: s.goals.map((x) => { if (x.id !== g.id) return x; if (date !== '') return { ...x, date }; const rest = { ...x }; delete rest.date; return rest; }) })); }} />
                  {g.date ? null : <MoneyField label={b.needed} value={g.monthlyCents ?? 0} onChange={(monthlyCents) => { change(g.id, { monthlyCents }); }} />}
                  {names.length > 1 ? <Select label={b.whose} value={String(g.owner)} options={owners(names, t.common.shared)} onChange={(v) => { change(g.id, { owner: toOwner(v) }); }} /> : null}
                  <div className="actions">
                    <button type="button" onClick={() => { setEditing(null); }}>{t.common.done}</button>
                    <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, goals: patch(s.goals, g.id, { paused: !g.paused }) }), t.common.changed); }}>{g.paused ? b.resume : b.pause}</button>
                    <RowTools list={saved.goals} row={g} onChange={(change) => { update((s) => ({ ...s, goals: change(s.goals) }), t.common.changed); }} />
                    <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== g.id) }), t.common.removed(g.name)); }}>{t.common.remove}</button>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <HiddenRows list={saved.goals} onChange={(change) => { update((s) => ({ ...s, goals: change(s.goals) })); }} />
      {plan.expenseCents > 0 && !saved.goals.some((g) => g.name === b.emergency) ? (
        <p className="hint">{b.emergencyNote(money(plan.expenseCents * 3, locale, true))} <button type="button" className="quiet" onClick={() => { add(b.emergency, plan.expenseCents * 3); }}>{t.common.add}: {b.emergency}</button></p>
      ) : null}
      <button type="button" className="second" onClick={() => { add(b.addGoal.replace(/^(Add a|Ajouter un) /, '').replace(/^./, (c) => c.toUpperCase()), 0); }}>{b.addGoal}</button>
    </section>
  );
}
