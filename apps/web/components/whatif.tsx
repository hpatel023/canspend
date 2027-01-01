'use client';
import type { Province } from '@charles/tax-engine';
import { type ReactNode, useMemo, useState } from 'react';
import { byName } from '../lib/format.ts';
import { adultNames } from '../lib/people.ts';
import { type Change, homes, outcome } from '../lib/whatif.ts';
import { useResults, useStore } from './store.tsx';
import { Cents, DateField, MoneyField, Radios, Scroll, Select } from './ui.tsx';

type Kind = Change['kind'];
const KINDS: Kind[] = ['pay', 'second-job', 'job-loss', 'leave', 'baby', 'move-in', 'separate', 'retire', 'province', 'rrsp'];

/** Tax and benefits run again together, so a raise shows what is left after higher tax and lower benefits. Nothing is saved. */
export function WhatIf() {
  const { t, locale, saved, facts, today } = useStore();
  const results = useResults();
  const w = t.whatIf;
  const names = adultNames(saved, t);
  const [kind, setKind] = useState<Kind>('pay');
  const [who, setWho] = useState('0');
  const [down, setDown] = useState(false);
  const [province, setProvince] = useState<Province>(saved.province);
  const [birthDate, setBirthDate] = useState('');
  const [cents, setCents] = useState({ amount: 0, pay: 0, ei: 0, cpp: 0, oas: 0, pension: 0 });
  const amount = (key: keyof typeof cents, label: string): ReactNode => <MoneyField key={`${kind}${key}`} label={label} value={cents[key]} onChange={(v) => { setCents({ ...cents, [key]: v }); }} />;

  const adult = Number(who);
  const change = ((): Change | null => {
    switch (kind) {
      case 'pay': return cents.amount > 0 ? { kind, who: adult, cents: down ? -cents.amount : cents.amount } : null;
      case 'second-job': case 'rrsp': return cents.amount > 0 ? { kind, who: adult, cents: cents.amount } : null;
      case 'job-loss': case 'leave': return { kind, who: adult, payCents: cents.pay, eiCents: cents.ei };
      case 'retire': return { kind, who: adult, cppCents: cents.cpp, oasCents: cents.oas, pensionCents: cents.pension };
      case 'baby': return { kind };
      case 'separate': return { kind, childrenWith: adult };
      case 'move-in': return birthDate !== '' && birthDate < today ? { kind, birthDate, payCents: cents.pay } : null;
      case 'province': return province === saved.province ? null : { kind, province };
    }
  })();
  const key = JSON.stringify(change);
  const profile = results?.situation.tax ? results.profile : null;
  const shown = useMemo(() => {
    const picked = JSON.parse(key) as Change | null;
    if (!facts || !profile || !picked) return null;
    const { before, after } = homes(profile, picked, today);
    return { now: outcome(before, facts.programs, today, facts.tables), then: outcome(after, facts.programs, today, facts.tables) };
  }, [facts, profile, key, today]);
  if (!profile) return null;

  const allowed = KINDS.filter((k) => (k === 'separate' ? names.length > 1 : k === 'move-in' ? names.length === 1 : true));
  const asksWho = names.length > 1 && !['baby', 'province', 'separate'].includes(kind);
  const people = names.map((n, i) => [String(i), n] as const);
  return (
    <details>
      <summary><h2>{w.title}</h2></summary>
      <p>{w.note}</p>
      <Select label={w.pick} value={kind} options={allowed.map((k) => [k, w.kinds[k]] as const)} onChange={setKind} />
      {asksWho ? <Radios legend={w.who} value={who} options={people} onChange={setWho} /> : null}
      {kind === 'pay' ? <Radios legend={w.direction} value={down ? 'less' : 'more'} options={[['more', w.more], ['less', w.less]]} onChange={(v) => { setDown(v === 'less'); }} /> : null}
      {kind === 'pay' || kind === 'second-job' || kind === 'rrsp' ? amount('amount', w.amount) : null}
      {kind === 'job-loss' || kind === 'leave' ? <>{amount('pay', w.payLeft)}{amount('ei', w.ei)}</> : null}
      {kind === 'retire' ? <>{amount('cpp', t.incomeKinds.cppBenefits)}{amount('oas', t.incomeKinds.oas)}{amount('pension', t.incomeKinds.pension)}<p className="hint">{w.perYear}</p></> : null}
      {kind === 'separate' && saved.kids.length > 0 ? <Radios legend={w.childrenWith} value={who} options={people} onChange={setWho} /> : null}
      {kind === 'move-in' ? <><DateField label={w.partnerBirth} value={birthDate} onChange={setBirthDate} />{amount('pay', w.partnerPay)}<p className="hint">{w.partnerNote}</p></> : null}
      {kind === 'province' ? <Select label={t.pay.provinceTitle} value={province} options={byName(t.provinces, locale)} onChange={setProvince} /> : null}
      {shown ? (
        <div role="status">
          <Scroll label={w.title}>
            <table>
              <thead><tr><td /><th scope="col">{w.before}</th><th scope="col">{w.after}</th><th scope="col">{w.difference}</th></tr></thead>
              <tbody>
                <Line label={w.keep} now={shown.now.keepCents} then={shown.then.keepCents} />
                <Line label={w.benefits} now={shown.now.benefitCents} then={shown.then.benefitCents} />
              </tbody>
              <tfoot><Line label={t.common.total} now={shown.now.keepCents + shown.now.benefitCents} then={shown.then.keepCents + shown.then.benefitCents} /></tfoot>
            </table>
          </Scroll>
          {kind === 'separate' || kind === 'move-in' ? <p className="hint">{w.twoHomes}</p> : null}
          {shown.now.complete && shown.then.complete ? null : <p className="note warn">{w.incomplete}</p>}
          <p className="hint">{w.benefitNote}</p>
        </div>
      ) : null}
    </details>
  );
}

function Line({ label, now, then }: { label: string; now: number; then: number }) {
  return <tr><th scope="row">{label}</th><td><Cents value={now} whole /></td><td><Cents value={then} whole /></td><td><Cents value={then - now} whole /></td></tr>;
}
