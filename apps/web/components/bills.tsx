'use client';
import {
  FREQUENCIES, type Flow, type Frequency, type ImportResult, type Recurring, type Subscription, addDays, cashForecast, categorize, findRecurring, flagSubscriptions, lastDays, mergeTransactions, merchantKey, parseBankFile, yearly,
} from '@charles/budget';
import { useId, useMemo, useState } from 'react';
import { longDate, money, shortDate } from '../lib/format.ts';
import { newId, patch } from '../lib/people.ts';
import { isCouple } from '../lib/saved.ts';
import { useStore } from './store.tsx';
import { Cents, Check, DateField, Gate, MoneyField, Select, TextField } from './ui.tsx';

export function Bills() {
  const { t } = useStore();
  return (
    <>
      <h1>{t.bills.title}</h1>
      <p>{t.bills.intro}</p>
      <Gate needsData={false}><List /></Gate>
    </>
  );
}

function List() {
  const { t, locale, saved, update, today } = useStore();
  const b = t.bills;
  const found = useMemo(() => findRecurring(saved.transactions, today, saved.corrections), [saved.transactions, saved.corrections, today]);
  const flags = flagSubscriptions(saved.subscriptions, found, today);
  const known = new Set(saved.subscriptions.map((s) => merchantKey(s.name)));
  const fresh = found.filter((f) => !known.has(merchantKey(f.name)));
  const live = saved.subscriptions.filter((s) => s.state !== 'cancelled' && s.state !== 'paused');
  const total = live.reduce((n, s) => n + yearly(s.cents, s.every), 0);
  const rarely = live.filter((s) => s.rarelyUsed).reduce((n, s) => n + yearly(s.cents, s.every), 0);

  const flows: Flow[] = [
    ...live.map((s): Flow => ({ name: s.name, cents: -s.cents, every: s.every, start: s.nextDate ?? addDays(today, 1) })),
  ];
  const { days, lowest } = cashForecast(saved.bankCents, flows, today, addDays(today, 30));

  const confirm = (r: Recurring): void => {
    update((s) => ({ ...s, subscriptions: [...s.subscriptions, { id: newId(), name: r.name, category: r.category, cents: r.cents, every: r.every, nextDate: r.nextDate }] }), t.common.changed);
  };
  return (
    <>
      <Import />
      {fresh.length > 0 ? (
        <section>
          <h2>{b.regular}</h2>
          <p className="hint">{b.regularNote}</p>
          <ul className="rows">
            {fresh.map((r) => (
              <li key={r.key} className="line">
                <span><strong>{r.name}</strong><br /><span className="hint">{t.frequency[r.every]}{r.varies ? `, ${b.varies}` : ''} · {b.next} {shortDate(r.nextDate, locale)}{r.raisedFrom === null ? '' : ` · ${b.raised(money(r.raisedFrom, locale))}`}</span></span>
                <Cents value={r.cents} />
                <button type="button" className="second" aria-label={`${b.confirm}: ${r.name}`} onClick={() => { confirm(r); }}>{t.common.add}</button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2>{b.list}</h2>
        {saved.subscriptions.length === 0 ? <p className="hint">{b.none}</p> : <p className="big"><Cents value={total} whole /> <small>{b.perYear}</small></p>}
        {rarely > 0 ? <p className="note">{b.saveIdea} <strong><Cents value={rarely} whole /></strong> {b.perYear}.</p> : null}
        <ul className="cards">
          {saved.subscriptions.map((s) => <li key={s.id}><One s={s} flags={flags.get(s.id) ?? []} raised={found.find((f) => merchantKey(f.name) === merchantKey(s.name))?.raisedFrom ?? null} /></li>)}
        </ul>
        <AddBill />
      </section>

      {live.length > 0 ? (
        <section>
          <h2>{b.calendar}</h2>
          <MoneyField label={b.balance} value={saved.bankCents} onChange={(bankCents) => { update((s) => ({ ...s, bankCents })); }} />
          {saved.bankCents > 0 && lowest ? <p className={lowest.balanceCents < 0 ? 'note warn' : 'note'}>{lowest.balanceCents < 0 ? b.low(money(lowest.balanceCents, locale), longDate(lowest.date, locale)) : b.fine}</p> : null}
          <ul className="rows">{days.map((d) => <li key={d.date} className="line"><span>{longDate(d.date, locale)}<br /><span className="hint">{d.events.map((e) => e.name).join(', ')}</span></span><Cents value={-d.events.reduce((n, e) => n + e.cents, 0)} /></li>)}</ul>
        </section>
      ) : null}
      <Transactions />
    </>
  );
}

function Import() {
  const { t, locale, update } = useStore();
  const b = t.bills;
  const id = useId();
  const [read, setRead] = useState<ImportResult | null>(null);
  return (
    <section className="card">
      <label htmlFor={id}><strong>{b.file}</strong></label>
      <p className="hint" id={`${id}h`}>{b.fileNote}</p>
      <input id={id} type="file" accept=".csv,.ofx,.qfx,.txt" aria-describedby={`${id}h`} onChange={(e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 10_000_000) {
          setRead({ ok: false, problem: 'too-large' });
          return;
        }
        void file.text().then((text) => { setRead(parseBankFile(text)); });
        e.target.value = '';
      }} />
      <div role="status">
        {read === null ? null : read.ok ? (
          <>
            <p>{b.found(read.transactions.length)} {read.skipped > 0 ? b.skipped(read.skipped) : ''}</p>
            <ul className="rows small">{read.transactions.slice(0, 5).map((x) => <li key={x.id} className="line"><span>{shortDate(x.date, locale)} {x.name}</span><Cents value={x.cents} /></li>)}</ul>
            <div className="actions">
              <button type="button" onClick={() => { update((s) => ({ ...s, transactions: mergeTransactions(s.transactions, read.transactions) }), t.common.changed); setRead(null); }}>{b.keep}</button>
              <button type="button" className="quiet" onClick={() => { setRead(null); }}>{b.discard}</button>
            </div>
          </>
        ) : <p className="note warn">{b.problems[read.problem]}</p>}
      </div>
    </section>
  );
}

function One({ s, flags, raised }: { s: Subscription; flags: string[]; raised: number | null }) {
  const { t, locale, update } = useStore();
  const b = t.bills;
  const set = (change: Partial<Subscription>, label?: string): void => { update((x) => ({ ...x, subscriptions: patch(x.subscriptions, s.id, change) }), label); };
  return (
    <article className={s.state === 'cancelled' || s.state === 'paused' ? 'card paused' : 'card'} aria-label={s.name}>
      <div className="line">
        <span><strong>{s.name}</strong><br /><span className="hint">{money(s.cents, locale)} {t.frequency[s.every]}{s.nextDate ? ` · ${b.next} ${shortDate(s.nextDate, locale)}` : ''}</span></span>
        <span><Cents value={yearly(s.cents, s.every)} whole /><br /><span className="hint">{b.perYear}</span></span>
      </div>
      <p className="tags">
        {s.state === 'cancelled' ? <span className="tag">{b.cancelled}</span> : s.state === 'paused' ? <span className="tag">{t.budget.paused}</span> : null}
        {flags.map((f) => <span className="tag needs-info" key={f}>{b.flags[f as keyof typeof b.flags]}</span>)}
        {raised === null ? null : <span className="tag needs-info">{b.raised(money(raised, locale))}</span>}
      </p>
      {s.state === 'cancelling' ? <><p className="note">{b.cancelHelp}</p><button type="button" onClick={() => { set({ state: 'cancelled' }, t.common.changed); }}>{b.confirmStopped}</button></> : null}
      <Check label={b.rarely} checked={s.rarelyUsed ?? false} onChange={(rarelyUsed) => { set({ rarelyUsed }); }} />
      <details>
        <summary>{t.common.edit}</summary>
        <TextField label={t.common.name} value={s.name} onChange={(name) => { set({ name }); }} />
        <MoneyField label={t.common.amount} value={s.cents} onChange={(cents) => { set({ cents }); }} />
        <Select label={t.common.howOften} value={s.every} options={(Object.keys(FREQUENCIES) as Frequency[]).map((f) => [f, t.frequency[f]] as const)} onChange={(every) => { set({ every }); }} />
        <DateField label={b.next} value={s.nextDate ?? ''} onChange={(nextDate) => { if (nextDate !== '') set({ nextDate }); }} />
        <DateField label={`${b.trial} (${t.common.optional})`} value={s.trialEnds ?? ''} onChange={(trialEnds) => { if (trialEnds !== '') set({ trialEnds }); }} />
      </details>
      <div className="actions">
        {s.state === undefined || s.state === 'keep' ? (
          <>
            <button type="button" className="quiet" onClick={() => { set({ state: 'cancelling' }); }}>{b.cancel}</button>
            <button type="button" className="quiet" onClick={() => { set({ state: 'paused' }, t.common.changed); }}>{b.pause}</button>
          </>
        ) : <button type="button" className="quiet" onClick={() => { set({ state: 'keep' }, t.common.changed); }}>{b.keepIt}</button>}
        <button type="button" className="quiet" onClick={() => { update((x) => ({ ...x, subscriptions: x.subscriptions.filter((y) => y.id !== s.id) }), t.common.removed(s.name)); }}>{t.common.remove}</button>
      </div>
    </article>
  );
}

function AddBill() {
  const { t, saved, update } = useStore();
  const [name, setName] = useState('');
  const [cents, setCents] = useState(0);
  const [every, setEvery] = useState<Frequency>('monthly');
  const [budget, setBudget] = useState(false);
  const [n, setN] = useState(0);
  return (
    <form className="card" onSubmit={(e) => {
      e.preventDefault();
      if (name.trim() === '' || cents === 0) return;
      const category = categorize(name, saved.corrections);
      update((s) => ({
        ...s,
        subscriptions: [...s.subscriptions, { id: newId(), name: name.trim(), category, cents, every }],
        items: budget ? [...s.items, { id: newId(), kind: 'expense', name: name.trim(), category, cents, every, owner: isCouple(s) ? 'shared' : 0 }] : s.items,
      }), t.common.changed);
      setName('');
      setCents(0);
      setN(n + 1);
    }}>
      <h3>{t.bills.addOne}</h3>
      <TextField label={t.common.name} value={name} onChange={setName} />
      <MoneyField key={n} label={t.common.amount} value={cents} onChange={setCents} />
      <Select label={t.common.howOften} value={every} options={(Object.keys(FREQUENCIES) as Frequency[]).map((f) => [f, t.frequency[f]] as const)} onChange={setEvery} />
      <Check label={t.bills.toBudget} checked={budget} onChange={setBudget} />
      <button type="submit" className="second">{t.common.add}</button>
    </form>
  );
}

function Transactions() {
  const { t, locale, saved, update, today } = useStore();
  const b = t.bills;
  if (saved.transactions.length === 0) return null;
  const spent = new Map<string, number>();
  for (const x of lastDays(saved.transactions, today, 30)) if (x.cents < 0) {
    const c = categorize(x.name, saved.corrections);
    spent.set(c, (spent.get(c) ?? 0) - x.cents);
  }
  const names = t.budget.categories;
  return (
    <>
      <section>
        <h2>{b.spentMonth}</h2>
        <table className="sum"><tbody>{[...spent].sort(([, x], [, y]) => y - x).map(([c, cents]) => <tr key={c}><th scope="row">{names[c] ?? c}</th><td><Cents value={cents} /></td></tr>)}</tbody></table>
      </section>
      <details>
        <summary>{b.transactions} ({String(saved.transactions.length)})</summary>
        <ul className="rows">
          {saved.transactions.slice(0, 100).map((x) => (
            <li key={x.id} className="line">
              <span>{x.name}<br /><span className="hint">{shortDate(x.date, locale)}</span></span>
              <Cents value={x.cents} />
              <select aria-label={`${b.category}: ${x.name}`} value={categorize(x.name, saved.corrections)} onChange={(e) => { const to = e.target.value; update((s) => ({ ...s, corrections: { ...s.corrections, [merchantKey(x.name)]: to } }), t.common.changed); }}>
                {Object.entries(names).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
              <button type="button" className="quiet" aria-label={`${t.common.remove}: ${x.name}`} onClick={() => { update((s) => ({ ...s, transactions: s.transactions.filter((y) => y.id !== x.id) }), t.common.removed(x.name)); }}>{t.common.remove}</button>
            </li>
          ))}
        </ul>
        <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, transactions: [] }), t.common.removed(b.transactions)); }}>{b.deleteAll}</button>
      </details>
    </>
  );
}
