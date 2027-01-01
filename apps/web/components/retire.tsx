'use client';
import { type PensionRules, catchUpMonths, pensionAt, pensionTotal } from '@charles/budget';
import type { Province } from '@charles/tax-engine';
import Link from 'next/link';
import { useState } from 'react';
import { money, percent } from '../lib/format.ts';
import { DRAW_YEARS, rrspOrTfsa } from '../lib/saving-choice.ts';
import { ONTARIO, type Place } from '../lib/try-pay.ts';
import { RateField, Rules, attempt } from './plan-fields.tsx';
import { useResults, useStore } from './store.tsx';
import { Cents, MoneyField, NumberField, Scroll, Select } from './ui.tsx';

const BY_AGE = [75, 80, 85, 90];

/** One pension at the earliest, usual and latest start, and at an age the visitor picks. */
function StartAges({ kind, rules, example }: { kind: 'cpp' | 'oas'; rules: PensionRules; example: number }) {
  const { t, locale } = useStore();
  const r = t.plans.retire;
  const [full, setFull] = useState(example);
  const [pick, setPick] = useState(rules.fullAge);
  const ages = [...new Set([rules.firstAge, rules.fullAge, rules.lastAge, pick])].sort((a, b) => a - b);
  const rows = ages.map((age) => ({ age, cents: pensionAt(full, age, rules) }));
  const best = BY_AGE.map((by) => Math.max(...rows.map((x) => pensionTotal(x.cents, x.age, by))));
  const range = Array.from({ length: rules.lastAge - rules.firstAge + 1 }, (_, i) => String(rules.firstAge + i));
  return (
    <>
      <h3>{r.pensions[kind]}</h3>
      <div className="grid">
        <MoneyField label={r.full[kind]} hint={r.fullHint} value={full} onChange={setFull} />
        <Select label={r.pick} value={String(pick)} options={range.map((a) => [a, r.age(Number(a))] as const)} onChange={(a) => { setPick(Number(a)); }} />
      </div>
      {full > 0 ? (
        <>
          <Scroll label={r.pensions[kind]}><table data-pension={kind}>
            <thead><tr><th scope="col">{r.start}</th><th scope="col">{r.monthly}</th>{BY_AGE.map((by) => <th key={by} scope="col">{r.by(by)}</th>)}</tr></thead>
            <tbody>{rows.map((x) => (
              <tr key={x.age}>
                <th scope="row">{r.age(x.age)}</th><td><Cents value={x.cents} /></td>
                {BY_AGE.map((by, i) => { const total = pensionTotal(x.cents, x.age, by); return <td key={by}>{total === best[i] ? <strong>{money(total, locale, true)}</strong> : <Cents value={total} whole />}</td>; })}
              </tr>
            ))}</tbody>
          </table></Scroll>
          <p className="hint">{r.bold}</p>
          <ul>{rows.slice(1).map((later, i) => {
            const early = rows[i];
            const at = early ? catchUpMonths(early, later) : null;
            return early && at !== null ? <li key={later.age}>{r.catchUp(later.age, early.age, Math.floor(at / 12), at % 12)}</li> : null;
          })}</ul>
        </>
      ) : null}
    </>
  );
}

function Savings() {
  const { t, locale, facts, today } = useStore();
  const results = useResults();
  const s = t.plans.savings;
  const [f, setF] = useState<{ pay: number; save: number; years: number | undefined; growth: string; later: number; where: Province | null }>({ pay: 7_000_000, save: 500_000, years: 25, growth: '0.03', later: 4_000_000, where: null });
  const set = (change: Partial<typeof f>): void => { setF({ ...f, ...change }); };
  if (!facts) return null;
  // Plans look ahead, so the newest table is used: next year's once it is recorded.
  const year = Object.keys(facts.tables).map(Number).filter((y) => y <= Number(today.slice(0, 4)) + 1).sort((a, b) => a - b).at(-1);
  const tables = year === undefined ? undefined : facts.tables[String(year)];
  if (year === undefined || !tables?.ontario) return null;
  const { ontario, federal, others = {} } = tables;
  const places = (['on', ...Object.keys(others)] as Province[]).sort((a, b) => t.provinces[a].localeCompare(t.provinces[b], locale));
  const home = results?.profile.province;
  const where = f.where ?? (home && places.includes(home) ? home : 'on');
  const table = others[where];
  const place: Place = table ? { id: where, table } : ONTARIO;
  const { years } = f;
  const c = years === undefined || f.save === 0 ? null : attempt(() => rrspOrTfsa({ payCents: f.pay, saveCents: f.save, years, growth: f.growth, laterCents: f.later }, year, federal, ontario, place));
  const gap = c ? c.rrspCents - c.tfsaCents : 0;
  // Under 1% either way is less than the guesses behind it.
  const verdict = c && Math.abs(gap) * 100 < c.tfsaCents ? s.same : gap > 0 ? s.rrspMore(money(gap, locale, true)) : s.tfsaMore(money(-gap, locale, true));
  return (
    <>
      <h2>{s.title}</h2>
      <p>{s.intro}</p>
      <div className="grid">
        <Select label={s.where} value={where} options={places.map((p) => [p, t.provinces[p]] as const)} onChange={(next) => { set({ where: next }); }} />
        <MoneyField label={s.pay} value={f.pay} onChange={(pay) => { set({ pay }); }} />
        <MoneyField label={s.save} value={f.save} onChange={(save) => { set({ save }); }} />
        <NumberField label={s.years} value={f.years} onChange={(next) => { set({ years: next }); }} />
        <RateField label={s.growth} value={f.growth} onChange={(growth) => { set({ growth }); }} />
        <MoneyField label={s.later} hint={s.laterHint} value={f.later} onChange={(later) => { set({ later }); }} />
      </div>
      {c ? (
        <div className="card" role="status">
          <p data-total="choice"><strong>{verdict}</strong></p>
          <table className="sum"><tbody>
            <tr><th scope="row">{s.tfsa}</th><td><Cents value={c.tfsaCents} whole /></td></tr>
            <tr><th scope="row">{s.rrsp}</th><td><Cents value={c.rrspCents} whole /></td></tr>
            <tr><th scope="row">{s.rrspSpent}</th><td><Cents value={c.rrspSpentCents} whole /></td></tr>
            <tr><th scope="row">{s.now(percent(c.rateNow, locale))}</th><td><Cents value={c.savedNowCents} whole /></td></tr>
            <tr><th scope="row">{s.out(percent(c.rateLater, locale))}</th><td><Cents value={c.taxLaterCents} whole /></td></tr>
          </tbody></table>
        </div>
      ) : <p className="note warn" role="status">{s.bad}</p>}
      <ul>{s.points.map((x) => <li key={x}>{x}</li>)}</ul>
      <p className="hint">{s.note(year, DRAW_YEARS)}</p>
      <p><Link href={`/${locale}/taxes`}>{s.room}</Link></p>
      <Rules group="savings" />
    </>
  );
}

/** Two choices before retirement: when each public pension starts, and where savings go. Nothing typed here is saved. */
export function Retire() {
  const { t, facts } = useStore();
  const r = t.plans.retire;
  if (!facts) return null;
  const rules = facts.planning.pension;
  return (
    <section>
      <h2>{r.title}</h2>
      <p>{r.intro}</p>
      <StartAges kind="cpp" rules={rules.cpp} example={80_000} />
      <StartAges kind="oas" rules={rules.oas} example={70_000} />
      <h3>{r.think}</h3>
      <ul>{r.points.map((x) => <li key={x}>{x}</li>)}</ul>
      <Rules group="pension" />
      <Savings />
    </section>
  );
}
