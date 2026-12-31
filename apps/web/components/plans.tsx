'use client';
import { type DebtOrder, type Flow, type MortgageInput, type PaymentPlan, addDays, addMonths, cashForecast, divideWindfall, goalFlows, mortgage, payDebts, project, rental, rentOrBuy } from '@charles/budget';
import Link from 'next/link';
import { useState } from 'react';
import { longDate, money, percentText, rateFromPercent } from '../lib/format.ts';
import { LINKS } from '../lib/links.ts';
import { newId, patch } from '../lib/people.ts';
import { type Property, netWorth, recordWorth } from '../lib/saved.ts';
import { Icon } from './icon.tsx';
import { HiddenRows, RowTools } from './rows.tsx';
import { School } from './school.tsx';
import { useResults, useStore } from './store.tsx';
import { Cents, Check, Gate, MoneyField, NumberField, Out, PageHead, Scroll, Select, TextField } from './ui.tsx';

const TABS = ['debt', 'home', 'money', 'worth', 'future', 'school', 'protect'] as const;
type Tab = (typeof TABS)[number];
const TAB_ICONS = { debt: 'bills', home: 'overview', money: 'star', worth: 'budget', future: 'sun', school: 'study', protect: 'shield' } as const;

export function Plans() {
  const { t } = useStore();
  const [tab, setTab] = useState<Tab>('debt');
  return (
    <>
      <PageHead page="plans" />
      <Gate needsData={false}>
        <div className="tilebar" role="group" aria-label={t.plans.title}>
          {TABS.map((x) => <button key={x} type="button" aria-pressed={x === tab} onClick={() => { setTab(x); }}><Icon name={TAB_ICONS[x]} />{t.plans.tabs[x]}</button>)}
        </div>
        {tab === 'debt' ? <Debts /> : tab === 'home' ? <Home /> : tab === 'money' ? <Windfall /> : tab === 'worth' ? <Worth /> : tab === 'future' ? <Future /> : tab === 'school' ? <School /> : <Protect />}
      </Gate>
    </>
  );
}

const zero = (text: string): string | null => (text.trim() === '' ? '0' : rateFromPercent(text));
/** The engines refuse numbers that cannot work, such as a payment below the interest. The page then asks for other numbers. */
function attempt<T>(work: () => T): T | null {
  try {
    return work();
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

function RateField({ label, value, onChange }: { label: string; value: string; onChange: (rate: string) => void }) {
  const { t } = useStore();
  const [text, setText] = useState(percentText(value));
  return <TextField label={label} value={text} max={8} numeric error={zero(text) === null ? t.common.badRate : null} onChange={(next) => { setText(next); const rate = zero(next); if (rate !== null) onChange(rate); }} />;
}

function Debts() {
  const { t, locale, saved, update } = useStore();
  const d = t.plans.debt;
  const [extra, setExtra] = useState(0);
  const plans = (['highest-rate', 'smallest-balance'] as DebtOrder[]).map((order) => ({ order, plan: payDebts(saved.debts, extra, order) }));
  const ready = saved.debts.some((x) => x.balanceCents > 0);
  return (
    <section>
      <h2>{d.title}</h2>
      <ul className="cards">
        {saved.debts.filter((x) => !x.hidden).map((x) => (
          <li key={x.id} className="card across">
            <TextField label={t.common.name} value={x.name} onChange={(name) => { update((s) => ({ ...s, debts: patch(s.debts, x.id, { name }) })); }} />
            <MoneyField label={d.balance} value={x.balanceCents} onChange={(balanceCents) => { update((s) => ({ ...s, debts: patch(s.debts, x.id, { balanceCents }) })); }} />
            <RateField label={d.rate} value={x.yearlyRate} onChange={(yearlyRate) => { update((s) => ({ ...s, debts: patch(s.debts, x.id, { yearlyRate }) })); }} />
            <MoneyField label={d.minimum} value={x.minimumCents} onChange={(minimumCents) => { update((s) => ({ ...s, debts: patch(s.debts, x.id, { minimumCents }) })); }} />
            <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, debts: s.debts.filter((y) => y.id !== x.id) }), t.common.removed(x.name)); }}>{t.common.remove}</button>
            <RowTools list={saved.debts} row={x} onChange={(change) => { update((s) => ({ ...s, debts: change(s.debts) }), t.common.changed); }} />
          </li>
        ))}
      </ul>
      <HiddenRows list={saved.debts} onChange={(change) => { update((s) => ({ ...s, debts: change(s.debts) })); }} />
      <button type="button" className="second" onClick={() => { update((s) => ({ ...s, debts: [...s.debts, { id: newId(), name: `${t.budget.categories.debt ?? ''} ${String(s.debts.length + 1)}`, balanceCents: 0, yearlyRate: '0', minimumCents: 0 }] })); }}>{d.add}</button>
      {ready ? (
        <>
          <MoneyField label={d.extra} value={extra} onChange={setExtra} />
          <Scroll label={d.title}>
            <table>
              <thead><tr><td /><th scope="col">{d.time}</th><th scope="col">{d.interest}</th></tr></thead>
              <tbody>{plans.map(({ order, plan }) => <tr key={order}><th scope="row">{order === 'highest-rate' ? d.highest : d.smallest}</th>{plan ? <><td>{d.months(plan.months)}</td><td><Cents value={plan.totalInterestCents} /></td></> : <td colSpan={2}>{d.never}</td>}</tr>)}</tbody>
            </table>
          </Scroll>
          <p className="hint">{d.note}</p>
        </>
      ) : null}
      <p className="note">{d.payday} <Out href={LINKS.debt[locale]}>{d.help}</Out></p>
    </section>
  );
}

const PLANS: PaymentPlan[] = ['monthly', 'semi-monthly', 'biweekly', 'weekly', 'accelerated-biweekly', 'accelerated-weekly'];
const HOME_PROGRAMS = new Set(['home-buyers-amount', 'home-buyers-plan', 'first-home-savings-account', 'first-time-home-buyers-gst-hst-rebate', 'gst-hst-new-housing-rebate']);

interface HomeForm {
  price: number;
  down: number;
  rate: string;
  years: number | undefined;
  plan: PaymentPlan;
  extra: number;
  term: number | undefined;
  renewal: string;
  costs: number;
  closing: number;
  variable: boolean;
}

function Home() {
  const { t, locale } = useStore();
  const results = useResults();
  const h = t.plans.home;
  const [f, setF] = useState<HomeForm>({ price: 50_000_000, down: 10_000_000, rate: '0.05', years: 25, plan: 'monthly', extra: 0, term: 5, renewal: '0.05', costs: 60_000, closing: 1_000_000, variable: false });
  const [r, setR] = useState<{ rent: number; stay: number | undefined; growth: string; savings: string; inflation: string }>({ rent: 200_000, stay: 7, growth: '0.02', savings: '0.03', inflation: '0.02' });
  const set = (change: Partial<typeof f>): void => { setF({ ...f, ...change }); };
  const input: MortgageInput | null = f.price > f.down && f.years !== undefined && f.years >= 1 && f.years <= 40 && f.term !== undefined && f.term >= 1 && f.term <= f.years ? { principalCents: f.price - f.down, yearlyRate: f.rate, years: f.years, plan: f.plan, compounding: f.variable ? 12 : 2, extraPerYearCents: f.extra, termYears: f.term, renewalRate: f.renewal } : null;
  const m = input ? attempt(() => mortgage(input)) : null;
  const PER_YEAR: Record<PaymentPlan, number> = { monthly: 12, 'semi-monthly': 24, biweekly: 26, weekly: 52, 'accelerated-biweekly': 26, 'accelerated-weekly': 52 };
  const yearCost = m ? m.paymentCents * PER_YEAR[f.plan] : 0;
  const stay = r.stay !== undefined && r.stay >= 1 && r.stay <= 40 ? r.stay : null;
  const compare = m && stay !== null ? attempt(() => rentOrBuy({
    years: stay, rentMonthlyCents: r.rent, rentRaise: r.inflation, priceCents: f.price, downCents: f.down, closingCents: f.closing, mortgageYearsCents: m.years.map((y) => y.interestCents + y.principalCents),
    balanceCents: m.years[stay - 1]?.balanceCents ?? 0, ownYearCents: f.costs * 12, costRaise: r.inflation, homeGrowth: r.growth, savingsGrowth: r.savings, sellingRate: '0.05',
  })) : null;
  const programs = results?.all.filter((a) => HOME_PROGRAMS.has(a.program.id) && a.outcome === 'likely') ?? [];
  return (
    <section>
      <h2>{h.title}</h2>
      <div className="grid">
        <MoneyField label={h.price} value={f.price} onChange={(price) => { set({ price }); }} />
        <MoneyField label={h.down} value={f.down} onChange={(down) => { set({ down }); }} />
        <RateField label={h.rate} value={f.rate} onChange={(rate) => { set({ rate }); }} />
        <NumberField label={h.years} value={f.years} onChange={(years) => { set({ years }); }} />
        <Select label={h.plan} value={f.plan} options={PLANS.map((p) => [p, t.plans.plan[p]] as const)} onChange={(plan) => { set({ plan }); }} />
        <Select label={h.rate} value={f.variable ? 'v' : 'f'} options={[['f', h.compounding], ['v', h.variable]]} onChange={(v) => { set({ variable: v === 'v' }); }} />
        <MoneyField label={h.extra} value={f.extra} onChange={(extra) => { set({ extra }); }} />
        <NumberField label={h.term} value={f.term} onChange={(term) => { set({ term }); }} />
        <RateField label={h.renewal} value={f.renewal} onChange={(renewal) => { set({ renewal }); }} />
        <MoneyField label={h.closing} value={f.closing} onChange={(closing) => { set({ closing }); }} />
        <MoneyField label={h.costs} value={f.costs} onChange={(costs) => { set({ costs }); }} />
      </div>
      {m ? (
        <div className="card" role="status">
          <p>{h.payment}, {t.plans.plan[f.plan].toLowerCase()}</p>
          <p className="big" data-total="payment"><Cents value={m.paymentCents} /></p>
          <table className="sum"><tbody>
            <tr><th scope="row">{h.full}</th><td><Cents value={Math.round(yearCost / 12) + f.costs} /></td></tr>
            <tr><th scope="row">{h.upfront}</th><td><Cents value={f.down + f.closing} /></td></tr>
            <tr><th scope="row">{h.interest}</th><td><Cents value={m.totalInterestCents} whole /></td></tr>
            {m.balanceAtTermCents === null ? null : <tr><th scope="row">{h.left}</th><td><Cents value={m.balanceAtTermCents} whole /></td></tr>}
            {m.renewalPaymentCents === null ? null : <tr><th scope="row">{h.atRenewal}</th><td><Cents value={m.renewalPaymentCents} /></td></tr>}
          </tbody></table>
          <details><summary>{h.balance}</summary><Scroll label={h.balance}><table><thead><tr><th scope="col">{h.year}</th><th scope="col">{h.interest}</th><th scope="col">{h.principal}</th><th scope="col">{h.balance}</th></tr></thead><tbody>{m.years.map((y) => <tr key={y.year}><th scope="row">{y.year}</th><td><Cents value={y.interestCents} whole /></td><td><Cents value={y.principalCents} whole /></td><td><Cents value={y.balanceCents} whole /></td></tr>)}</tbody></table></Scroll></details>
        </div>
      ) : <p className="note warn">{h.bad}</p>}
      <p className="hint">{h.insurance} {h.penalty}</p>
      {programs.length > 0 ? <><h3>{h.programs}</h3><ul>{programs.map((a) => <li key={a.key}><Link href={`/${locale}/programs/${a.program.id}`}>{a.program.name[locale]}</Link></li>)}</ul></> : null}
      <h2>{h.rentOr}</h2>
      <div className="grid">
        <MoneyField label={h.rent} value={r.rent} onChange={(rent) => { setR({ ...r, rent }); }} />
        <NumberField label={h.stay} value={r.stay} onChange={(stayYears) => { setR({ ...r, stay: stayYears }); }} />
        <RateField label={h.growth} value={r.growth} onChange={(growth) => { setR({ ...r, growth }); }} />
        <RateField label={h.savings} value={r.savings} onChange={(savings) => { setR({ ...r, savings }); }} />
        <RateField label={t.plans.future.inflation} value={r.inflation} onChange={(inflation) => { setR({ ...r, inflation }); }} />
      </div>
      {compare ? <table className="sum"><tbody><tr><th scope="row">{h.renting}</th><td><Cents value={compare.rentCents} whole /></td></tr><tr><th scope="row">{h.buying}</th><td><Cents value={compare.buyCents} whole /></td></tr></tbody></table> : null}
      <p className="hint">{h.rentNote}</p>
      <Rentals />
    </section>
  );
}

function Rentals() {
  const { t, locale, saved, update } = useStore();
  const r = t.plans.rental;
  const change = (id: string, next: Partial<Property>): void => { update((s) => ({ ...s, properties: patch(s.properties, id, next) })); };
  return (
    <>
      <h2>{r.title}</h2>
      <ul className="cards">
        {saved.properties.map((x) => {
          const { cashCents, taxableCents } = rental(x);
          return (
            <li key={x.id} className="card">
              <TextField label={t.common.name} value={x.name} onChange={(name) => { change(x.id, { name }); }} />
              <div className="grid">
                <MoneyField label={r.rent} value={x.rentMonthlyCents} onChange={(rentMonthlyCents) => { change(x.id, { rentMonthlyCents }); }} />
                <MoneyField label={r.costs} value={x.costsMonthlyCents} onChange={(costsMonthlyCents) => { change(x.id, { costsMonthlyCents }); }} />
                <MoneyField label={r.interest} value={x.interestYearCents} onChange={(interestYearCents) => { change(x.id, { interestYearCents }); }} />
                <MoneyField label={r.principal} value={x.principalYearCents} onChange={(principalYearCents) => { change(x.id, { principalYearCents }); }} />
              </div>
              <table className="sum"><tbody>
                <tr><th scope="row">{r.cash}</th><td><Cents value={cashCents} whole /></td></tr>
                <tr><th scope="row">{r.taxable}</th><td><Cents value={taxableCents} whole /></td></tr>
              </tbody></table>
              <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, properties: s.properties.filter((y) => y.id !== x.id) }), t.common.removed(x.name)); }}>{t.common.remove}</button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="second" onClick={() => { update((s) => ({ ...s, properties: [...s.properties, { id: newId(), name: `${r.title} ${String(s.properties.length + 1)}`, rentMonthlyCents: 0, costsMonthlyCents: 0, interestYearCents: 0, principalYearCents: 0 }] })); }}>{r.add}</button>
      <p className="hint">{r.note} <Out href={LINKS.rental[locale]}>{r.source}</Out></p>
    </>
  );
}

const KINDS = ['gift', 'prize', 'severance', 'refund', 'other'] as const;
function Windfall() {
  const { t, saved, update } = useStore();
  const w = t.plans.windfall;
  const [kind, setKind] = useState<(typeof KINDS)[number]>('gift');
  const [total, setTotal] = useState(0);
  const [tax, setTax] = useState(0);
  const [parts, setParts] = useState({ debt: 0, fund: 0, goals: 0, free: 0 });
  const [goal, setGoal] = useState('');
  const { leftCents, overCents } = divideWindfall(total, tax, parts);
  const [taxed = '', affects = ''] = w.answers[kind] ?? [];
  return (
    <section>
      <h2>{w.title}</h2>
      <Select label={w.kind} value={kind} options={KINDS.map((k) => [k, w.kinds[k]] as const)} onChange={setKind} />
      <dl className="card"><dt>{w.taxed}</dt><dd>{taxed}</dd><dt>{w.affects}</dt><dd>{affects}</dd></dl>
      <h3>{w.check}</h3>
      <ol>{w.checks.map((c) => <li key={c}>{c}</li>)}</ol>
      <MoneyField label={w.amount} value={total} onChange={setTotal} />
      <MoneyField label={w.tax} value={tax} onChange={setTax} />
      <MoneyField label={w.debt} value={parts.debt} onChange={(debt) => { setParts({ ...parts, debt }); }} />
      <MoneyField label={w.fund} value={parts.fund} onChange={(fund) => { setParts({ ...parts, fund }); }} />
      <MoneyField label={w.goals} value={parts.goals} onChange={(goals) => { setParts({ ...parts, goals }); }} />
      <MoneyField label={w.free} value={parts.free} onChange={(free) => { setParts({ ...parts, free }); }} />
      <p role="status" className={overCents > 0 ? 'note warn' : 'note'}>{overCents > 0 ? w.over : w.leftOver}: <strong><Cents value={overCents > 0 ? overCents : leftCents} /></strong></p>
      {parts.goals > 0 && saved.goals.length > 0 ? (
        <>
          <Select label={w.send} value={goal} options={[['', t.common.choose], ...saved.goals.map((g) => [g.id, g.name] as [string, string])]} onChange={setGoal} />
          <button type="button" className="second" disabled={goal === ''} onClick={() => { update((s) => ({ ...s, goals: patch(s.goals, goal, { savedCents: (s.goals.find((g) => g.id === goal)?.savedCents ?? 0) + parts.goals }) }), t.benefits.sent); setGoal(''); }}>{t.common.add}</button>
        </>
      ) : null}
    </section>
  );
}

function Worth() {
  const { t, locale, saved, update, today } = useStore();
  const w = t.plans.worth;
  const h = t.plans.history;
  const net = netWorth(saved);
  return (
    <section>
      <h2>{w.title}</h2>
      <p>{w.net}</p>
      <p className="big"><Cents value={net} whole /></p>
      {saved.debts.length > 0 ? <p className="hint">{w.note}</p> : null}
      <ul className="cards">{saved.things.filter((x) => !x.hidden).map((x) => (
        <li key={x.id} className="card">
          <TextField label={t.common.name} value={x.name} onChange={(name) => { update((s) => ({ ...s, things: patch(s.things, x.id, { name }) })); }} />
          <Select label={w.title} value={x.side} options={[['owned', w.owned], ['owed', w.owed]]} onChange={(to) => { update((s) => ({ ...s, things: patch(s.things, x.id, { side: to }) })); }} />
          <MoneyField label={t.common.amount} value={x.cents} onChange={(cents) => { update((s) => ({ ...s, things: patch(s.things, x.id, { cents }) })); }} />
          <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, things: s.things.filter((y) => y.id !== x.id) }), t.common.removed(x.name)); }}>{t.common.remove}</button>
          <RowTools list={saved.things} row={x} onChange={(change) => { update((s) => ({ ...s, things: change(s.things) }), t.common.changed); }} />
        </li>
      ))}</ul>
      <HiddenRows list={saved.things} onChange={(change) => { update((s) => ({ ...s, things: change(s.things) })); }} />
      <button type="button" className="second" onClick={() => { update((s) => ({ ...s, things: [...s.things, { id: newId(), name: t.common.other, side: 'owned', cents: 0 }] })); }}>{w.add}</button>
      <h2>{h.title}</h2>
      {saved.worth.length === 0 ? <p className="hint">{h.empty}</p> : (
        <Scroll label={h.title}><table>
          <thead><tr><th scope="col">{t.common.date}</th><th scope="col">{w.net}</th><th scope="col">{h.change}</th></tr></thead>
          <tbody>{saved.worth.map((x, i) => { const before = saved.worth[i - 1]; return <tr key={x.date}><th scope="row">{longDate(x.date, locale)}</th><td><Cents value={x.cents} whole /></td><td>{before ? <Cents value={x.cents - before.cents} whole /> : null}</td></tr>; }).reverse()}</tbody>
        </table></Scroll>
      )}
      <button type="button" className="second" onClick={() => { update((s) => recordWorth(s, today), t.common.changed); }}>{h.save}</button>
    </section>
  );
}

function Future() {
  const { t, locale, saved, update, today } = useStore();
  const f = t.plans.future;
  const [p, setP] = useState<{ now: number; monthly: number; years: number | undefined; low: string; high: string; inflation: string }>({ now: 1_000_000, monthly: 20_000, years: 20, low: '0.02', high: '0.06', inflation: '0.02' });
  const start = addDays(today, 1);
  const flows: Flow[] = [
    ...saved.items.filter((i) => !i.paused).map((i): Flow => ({ name: i.name, cents: i.kind === 'income' ? i.cents : -i.cents, every: i.every, start: i.nextDate ?? start })),
    ...saved.goals.flatMap((g) => goalFlows(g, today, start)),
  ];
  const { days, lowest } = cashForecast(saved.bankCents, flows, start, addMonths(today, 12));
  const years = p.years !== undefined && p.years >= 1 && p.years <= 80 ? p.years : null;
  const last = years === null ? undefined : attempt(() => project({ nowCents: p.now, monthlyCents: p.monthly, years, growthLow: p.low, growthHigh: p.high, inflation: p.inflation }))?.at(-1);
  return (
    <section>
      <h2>{f.title}</h2>
      {saved.items.length === 0 ? <p>{f.needBudget}</p> : (
        <>
          <MoneyField label={t.bills.balance} value={saved.bankCents} onChange={(bankCents) => { update((s) => ({ ...s, bankCents })); }} />
          <table className="sum"><tbody>
            {lowest ? <tr><th scope="row">{f.lowest}, {longDate(lowest.date, locale)}</th><td><Cents value={lowest.balanceCents} whole /></td></tr> : null}
            <tr><th scope="row">{f.end}</th><td><Cents value={days.at(-1)?.balanceCents ?? saved.bankCents} whole /></td></tr>
          </tbody></table>
        </>
      )}
      <h2>{f.project}</h2>
      <div className="grid">
        <MoneyField label={f.now} value={p.now} onChange={(now) => { setP({ ...p, now }); }} />
        <MoneyField label={f.monthly} value={p.monthly} onChange={(m) => { setP({ ...p, monthly: m }); }} />
        <NumberField label={f.years} value={p.years} onChange={(y) => { setP({ ...p, years: y }); }} />
        <RateField label={f.low} value={p.low} onChange={(low) => { setP({ ...p, low }); }} />
        <RateField label={f.high} value={p.high} onChange={(high) => { setP({ ...p, high }); }} />
        <RateField label={f.inflation} value={p.inflation} onChange={(inflation) => { setP({ ...p, inflation }); }} />
      </div>
      {last && years !== null ? <p role="status" className="card">{f.result(years)}: {f.between} <strong>{money(Math.min(last.lowCents, last.highCents), locale, true)}</strong> {f.and} <strong>{money(Math.max(last.lowCents, last.highCents), locale, true)}</strong></p> : <p className="note warn">{f.bad}</p>}
      <p className="hint">{f.note}</p>
    </section>
  );
}

function Protect() {
  const { t, locale, saved, update } = useStore();
  const p = t.plans.protect;
  const tracked = saved.tracked.protection ?? { status: 'not-started' as const, done: [] };
  return (
    <section>
      <h2>{p.title}</h2>
      {p.items.map((item, i) => <Check key={item} label={item} checked={tracked.done.includes(i)} onChange={(on) => { update((s) => ({ ...s, tracked: { ...s.tracked, protection: { ...tracked, done: on ? [...tracked.done, i] : tracked.done.filter((x) => x !== i) } } })); }} />)}
      <p><Out href={LINKS.attorney[locale]}>{p.link}</Out></p>
    </section>
  );
}

