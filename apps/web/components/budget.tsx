'use client';
import { FREQUENCIES, type Frequency, type Goal, type Item, type Owner, monthly, startingSplit, summarize } from '@charles/budget';
import { type HouseholdAssessment, type Profile, assessHousehold, householdTotal, situationOn } from '@charles/eligibility';
import { useState } from 'react';
import { longDate, money } from '../lib/format.ts';
import { adultNames, newId, patch } from '../lib/people.ts';
import { kept, paycheque, receivedBenefits } from '../lib/results.ts';
import { type Saved, isCouple } from '../lib/saved.ts';
import { useResults, useStore } from './store.tsx';
import { Cents, Check, DateField, Gate, MoneyField, NumberField, Radios, Scroll, Select, TextField } from './ui.tsx';

const SPENDING = ['housing', 'utilities', 'groceries', 'transport', 'phone-internet', 'insurance', 'health', 'children', 'debt', 'subscriptions', 'fitness', 'eating-out', 'fun', 'clothing', 'gifts', 'travel', 'pets', 'bank-fees', 'school', 'tax', 'other'];
const EARNING = ['pay', 'benefits', 'other-income', 'other'];

export function Budget() {
  const { t } = useStore();
  return (
    <>
      <h1>{t.budget.title}</h1>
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
  return (
    <>
      <section className="card">
        <table className="sum">
          <tbody>
            <tr><th scope="row">{b.income}</th><td data-total="income"><Cents value={s.incomeCents} /></td></tr>
            <tr><th scope="row">{b.spending}</th><td data-total="expense"><Cents value={-s.expenseCents} /></td></tr>
            <tr><th scope="row">{b.goals}</th><td data-total="goals"><Cents value={-s.goalCents} /></td></tr>
          </tbody>
          <tfoot><tr><th scope="row">{s.leftCents < 0 ? b.short : b.left}</th><td data-total="left"><Cents value={Math.abs(s.leftCents)} /></td></tr></tfoot>
        </table>
        <p className="hint">{t.common.month}</p>
        {s.leftCents < 0 && s.goalCents > 0 ? <p className="note warn">{b.shortGoals}</p> : null}
      </section>
      {saved.items.length === 0 ? <Suggest /> : null}

      {adults === 2 ? (
        <section className="card">
          <Radios legend={b.split} value={saved.split.by} options={[['equal', b.splits.equal], ['income', b.splits.income], ['custom', b.splits.custom]]} onChange={(by) => { update((x) => ({ ...x, split: by === 'custom' ? { by, firstShare: 50 } : { by } })); }} />
          {saved.split.by === 'custom' ? <NumberField label={b.firstShare(names[0] ?? '')} value={saved.split.firstShare} onChange={(v) => { update((x) => ({ ...x, split: { by: 'custom', firstShare: Math.min(100, v ?? 0) } })); }} /> : null}
          <Scroll label={b.people}>
            <table>
              <thead><tr><th scope="col">{b.people}</th><th scope="col">{b.income}</th><th scope="col">{b.own}</th><th scope="col">{b.pays}</th><th scope="col">{b.goals}</th><th scope="col">{b.keeps}</th></tr></thead>
              <tbody>{s.people.map((p, i) => <tr key={i}><th scope="row">{names[i]}</th><td><Cents value={p.incomeCents} whole /></td><td><Cents value={p.ownCents} whole /></td><td><Cents value={p.sharedCents} whole /></td><td><Cents value={p.goalCents} whole /></td><td><Cents value={p.leftCents} whole /></td></tr>)}</tbody>
            </table>
          </Scroll>
        </section>
      ) : null}

      <Items kind="income" title={b.income} />
      <Items kind="expense" title={b.spending} />
      {hidden.length > 0 ? (
        <details>
          <summary>{b.hidden} ({String(hidden.length)})</summary>
          <ul className="rows">{hidden.map((i) => <li key={i.id}>{i.name} <Cents value={monthly(i.cents, i.every)} /> <button type="button" className="quiet" onClick={() => { update((x) => ({ ...x, items: patch(x.items, i.id, { hidden: false }) }), t.common.changed); }}>{b.show}</button></li>)}</ul>
        </details>
      ) : null}
      <Goals />
      {unclaimed && unclaimed.counted.length > 0 ? (
        <section className="note">
          <h2>{b.pending}</h2>
          <p>{b.pendingNote}</p>
          <p><strong>{unclaimed.minCents === unclaimed.maxCents ? '' : `${t.overview.upTo} `}{money(unclaimed.maxCents, locale, true)}</strong> {t.overview.inYear}</p>
        </section>
      ) : null}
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
      let fromPay = 0;
      for (const job of person?.pays ?? []) {
        const pay = paycheque(job, person?.pays[0]?.id === job.id ? person.retirementPlanCents : 0, facts.tables, today);
        if (pay?.takeHome == null) continue;
        fromPay += pay.takeHome * FREQUENCIES[job.every];
        items.push(row('income', 'pay', names.length > 1 ? `${b.categories.pay ?? ''}: ${name}` : (b.categories.pay ?? ''), pay.takeHome, owner, job.every));
      }
      // Everything else after the year's tax: self-employment, pensions, and jobs with no paycheque figure.
      const rest = kept(tax, i).keep - fromPay;
      if (rest > 0) items.push(row('income', 'other-income', names.length > 1 ? `${b.categories['other-income'] ?? ''}: ${name}` : (b.categories['other-income'] ?? ''), Math.floor(rest / 12), owner));
    });
    for (const r of receivedBenefits(results.all)) items.push(row('income', 'benefits', facts.programs.find((p) => p.id === r.id)?.name[locale] ?? r.id, Math.floor(r.yearly / 12), names.length > 1 ? 'shared' : 0));
    const owner: Owner = names.length > 1 ? 'shared' : 0;
    const income = items.reduce((n, i) => n + monthly(i.cents, i.every), 0);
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
        {saved.goals.map((g) => {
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
                    <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== g.id) }), t.common.removed(g.name)); }}>{t.common.remove}</button>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {plan.expenseCents > 0 && !saved.goals.some((g) => g.name === b.emergency) ? (
        <p className="hint">{b.emergencyNote(money(plan.expenseCents * 3, locale, true))} <button type="button" className="quiet" onClick={() => { add(b.emergency, plan.expenseCents * 3); }}>{t.common.add}: {b.emergency}</button></p>
      ) : null}
      <button type="button" className="second" onClick={() => { add(b.addGoal.replace(/^(Add a|Ajouter un) /, '').replace(/^./, (c) => c.toUpperCase()), 0); }}>{b.addGoal}</button>
    </section>
  );
}

const benefitsOf = (all: readonly HouseholdAssessment[]): number =>
  all.filter((a) => a.outcome === 'likely' && a.program.type === 'benefit' && a.value.kind === 'exact').reduce((n, a) => n + (a.yearly?.minCents ?? 0), 0);

/** Tax and benefits run again together, so a raise shows what is left after higher tax and lower benefits. */
function WhatIf() {
  const { t, saved, facts, today } = useStore();
  const results = useResults();
  const b = t.budget;
  const [raise, setRaise] = useState(0);
  const [rrsp, setRrsp] = useState(0);
  const [baby, setBaby] = useState(false);
  const [who, setWho] = useState('0');
  const [down, setDown] = useState(false);
  const names = adultNames(saved, t);
  if (!facts || !results?.situation.tax) return null;
  const i = Number(who);
  // Next year's benefits follow this year's income, so past figures are left out on both sides.
  const strip = (p: Profile): Profile => ({ ...p, adults: p.adults.map((a) => ({ ...a, assessed: {} })) as Profile['adults'] });
  const base = strip(results.profile);
  const changed: Profile = {
    ...base,
    adults: base.adults.map((a, k) => {
      if (k !== i || !a.income) return a;
      const jobs = a.income.jobs ?? [];
      const [first, ...rest] = jobs;
      const step = down ? -raise : raise;
      const income = first
        ? { ...a.income, jobs: [{ ...first, pay: Math.max(0, first.pay + step) }, ...rest] }
        : { ...a.income, selfEmployment: Math.max(0, (a.income.selfEmployment ?? 0) + step) };
      return { ...a, income: { ...income, deductions: { ...income.deductions, rrsp: (income.deductions?.rrsp ?? 0) + rrsp } } };
    }) as Profile['adults'],
    children: baby ? [...base.children, { birthDate: today, custody: 'full', answers: { 'child.hasDisabilityTaxCredit': false, 'child.receivesSpecialAllowance': false } }] : base.children,
  };
  const run = (p: Profile): { keep: number; benefits: number } => {
    const s = situationOn(p, today, facts.tables);
    return { keep: s.tax ? kept(s.tax, null).keep : 0, benefits: benefitsOf(assessHousehold(facts.programs, s)) };
  };
  const show = raise > 0 || rrsp > 0 || baby;
  const [now, then] = show ? [run(base), run(changed)] : [null, null];
  return (
    <details>
      <summary><h2>{b.whatIf}</h2></summary>
      <p>{b.whatIfNote}</p>
      {names.length > 1 ? <Radios legend={b.whatIfWho} value={who} options={[['0', names[0] ?? ''], ['1', names[1] ?? '']]} onChange={setWho} /> : null}
      <Radios legend={b.raise} value={down ? 'less' : 'more'} options={[['more', '+'], ['less', '−']]} onChange={(v) => { setDown(v === 'less'); }} />
      <MoneyField label={b.raise} value={raise} onChange={setRaise} />
      <MoneyField label={b.rrsp} value={rrsp} onChange={setRrsp} />
      <Check label={b.baby} checked={baby} onChange={setBaby} />
      {now ? (
        <Scroll label={b.whatIf}>
          <table>
            <thead><tr><td /><th scope="col">{b.before}</th><th scope="col">{b.after}</th><th scope="col">{b.difference}</th></tr></thead>
            <tbody>
              <tr><th scope="row">{b.keepRow}</th><td><Cents value={now.keep} whole /></td><td><Cents value={then.keep} whole /></td><td><Cents value={then.keep - now.keep} whole /></td></tr>
              <tr><th scope="row">{b.benefitRow}</th><td><Cents value={now.benefits} whole /></td><td><Cents value={then.benefits} whole /></td><td><Cents value={then.benefits - now.benefits} whole /></td></tr>
              <tr><th scope="row">{t.common.total}</th><td><Cents value={now.keep + now.benefits} whole /></td><td><Cents value={then.keep + then.benefits} whole /></td><td><strong><Cents value={then.keep + then.benefits - now.keep - now.benefits} whole /></strong></td></tr>
            </tbody>
          </table>
        </Scroll>
      ) : null}
    </details>
  );
}
