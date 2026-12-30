'use client';
import { summarize } from '@charles/budget';
import { type HouseholdAssessment, rank } from '@charles/eligibility';
import Link from 'next/link';
import { useState } from 'react';
import { longDate } from '../lib/format.ts';
import { patch } from '../lib/people.ts';
import { groupOf } from '../lib/results.ts';
import { isCouple, recordWorth } from '../lib/saved.ts';
import { useResults, useStore } from './store.tsx';
import { Check, MoneyField, Select } from './ui.tsx';

/** Five minutes a month: income, spending, leftover money and one next step. */
export function CheckIn() {
  const { t, locale, saved, update, today } = useStore();
  const results = useResults();
  const c = t.checkIn;
  const left = Math.max(0, summarize(saved.items, saved.goals, isCouple(saved) ? 2 : 1, saved.split, today).leftCents);
  const [ticked, setTicked] = useState({ income: false, spending: false });
  const [cents, setCents] = useState(left);
  const [goal, setGoal] = useState('');
  const next = (rank(results?.all ?? []) as HouseholdAssessment[]).find((a) => ['gateway', 'claim'].includes(groupOf(a)) && !['submitted', 'waiting', 'approved', 'received'].includes(saved.tracked[a.key]?.status ?? ''));
  const open = saved.goals.filter((g) => !g.paused);
  const thisMonth = saved.checkedIn.slice(0, 7) === today.slice(0, 7);
  return (
    <details>
      <summary><h2>{c.title}</h2></summary>
      <p>{c.note}{saved.checkedIn === '' ? '' : ` ${c.last(longDate(saved.checkedIn, locale))}`}</p>
      {thisMonth ? <p role="status" className="note">{c.done}</p> : (
        <>
          <Check label={c.income} checked={ticked.income} onChange={(income) => { setTicked({ ...ticked, income }); }} />
          <p><Link href={`/${locale}/start`}>{c.changeIncome}</Link></p>
          <Check label={c.spending} checked={ticked.spending} onChange={(spending) => { setTicked({ ...ticked, spending }); }} />
          {open.length > 0 ? (
            <div className="group">
              <h3>{c.leftover}</h3>
              <MoneyField label={t.common.amount} value={cents} onChange={setCents} />
              <Select label={t.budget.goals} value={goal} options={[['', t.common.choose], ...open.map((g): [string, string] => [g.id, g.name])]} onChange={setGoal} />
              <button type="button" className="second" disabled={goal === '' || cents === 0} onClick={() => {
                update((s) => ({ ...s, goals: patch(s.goals, goal, { savedCents: (s.goals.find((g) => g.id === goal)?.savedCents ?? 0) + cents }) }), t.benefits.sent);
                setGoal('');
                setCents(0);
              }}>{c.move}</button>
            </div>
          ) : null}
          <h3>{c.next}</h3>
          <p>{next ? <Link href={`/${locale}/benefits`}>{next.program.name[locale]}</Link> : c.noNext}</p>
          <button type="button" onClick={() => { update((s) => ({ ...(s.things.length + s.debts.length > 0 ? recordWorth(s, today) : s), checkedIn: today }), t.common.changed); }}>{c.finish}</button>
        </>
      )}
    </details>
  );
}
