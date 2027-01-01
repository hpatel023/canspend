'use client';
import { useState } from 'react';
import { money } from '../lib/format.ts';
import { adultNames } from '../lib/people.ts';
import { fromPaycheques, kept, paycheque, taxAlreadyTaken } from '../lib/results.ts';
import { ONTARIO, payCurve, samplePay } from '../lib/try-pay.ts';
import { PayCurve } from './pay-curve.tsx';
import { type Part, Split } from './split.tsx';
import { useResults, useStore } from './store.tsx';
import { Cents, Gate, PageHead, Radios } from './ui.tsx';

export function Pay() {
  return (
    <>
      <PageHead page="pay" />
      <Gate><Figures /></Gate>
    </>
  );
}

function Figures() {
  const { t, locale, saved, facts, today } = useStore();
  const results = useResults();
  const [view, setView] = useState<'all' | '0' | '1'>('all');
  const p = t.pay;
  // Outside Ontario the same line is named for any province or territory.
  const provincialLabel = saved.province === 'on' ? p.provincial : p.noProvincial;
  const tax = results?.situation.tax;
  if (!tax || !facts) return null;
  const names = adultNames(saved, t);
  const adult = names.length === 1 ? 0 : view === 'all' ? null : Number(view);
  const chosen = adult === null ? tax.adults : tax.adults.filter((_, i) => i === adult);
  const add = (of: (a: (typeof chosen)[number]) => number): number => chosen.reduce((n, a) => n + of(a), 0);
  const { gross, keep, complete } = kept(tax, adult);
  const paid = complete ? fromPaycheques(saved.people, tax, adult, facts.tables, today) : null;
  const rows: [string, number, Part['id']?][] = [
    [p.federal, -add((a) => a.federalTax), 'federal'],
    [p.cpp, -add((a) => a.cppAndEi), 'cpp'],
    [p.repay, -add((a) => a.benefitRepayment)],
    [p.credits, add((a) => a.refundableCredits)],
  ];
  // Credits paid as cash are part of what is kept, so the bar covers income and credits together.
  const parts: Part[] | null = !complete || add((a) => a.benefitRepayment) !== 0 ? null : [
    { id: 'keep', label: p.keep, cents: keep }, { id: 'federal', label: p.federal, cents: add((a) => a.federalTax) }, { id: 'provincial', label: provincialLabel, cents: add((a) => a.provincialTax ?? 0) }, { id: 'cpp', label: p.cpp, cents: add((a) => a.cppAndEi) },
  ];
  // Tax each employer takes, compared with the year's tax, gives the likely refund.
  const withheld = saved.people.slice(0, names.length).map((person) => {
    const pays = person.pays.map((j) => ({ job: j, pay: paycheque(j, person.pays[0]?.id === j.id ? person.retirementPlanCents : 0, facts.tables, today) }));
    const known = pays.every(({ job, pay }) => job.cents === 0 || (pay !== null && pay.provincialTax !== null));
    const periods = { weekly: 52, biweekly: 26, 'semi-monthly': 24, monthly: 12, quarterly: 4, yearly: 1 } as const;
    return { known, pays, year: pays.reduce((n, { job, pay }) => n + (pay ? (pay.federalTax + (pay.provincialTax ?? 0)) * periods[job.every] : 0), 0) };
  });
  // The same example as on the home page: one job in Ontario and nothing else. It shows the shape; the figures above use every answer.
  const both = saved.province === 'on' ? facts.tables[String(tax.year)] : undefined;
  const table = both?.ontario ? { federal: both.federal, ontario: both.ontario } : null;
  const ownGross = adult === null ? 0 : gross;
  const top = Math.max(15_000_000, Math.ceil((ownGross * 1.4) / 1_000_000) * 1_000_000);
  const curve = table ? payCurve(tax.year, table.federal, table.ontario, ONTARIO, Math.min(top, 100_000_000)) : null;
  const own = table && ownGross > 0 && ownGross <= top ? samplePay(ownGross, tax.year, table.federal, table.ontario) : null;
  const selected = withheld.map((w, i) => ({ ...w, i, result: tax.adults[i] })).filter(({ i }) => adult === null || i === adult);

  return (
    <>
      {names.length > 1 ? <Radios switcher legend={t.common.view} value={view} options={[['all', t.common.everyone], ['0', names[0] ?? ''], ['1', names[1] ?? '']]} onChange={setView} /> : null}
      <section className="card month year">
        <div>
          <p className="hint">{p.keep}</p>
          <p className="big lead"><Cents value={keep} whole /> <small>{p.keepYear}</small></p>
          <p className="hint">{p.keepAverage(money(Math.round(keep / 12), locale, true))}</p>
          {paid !== null && Math.abs(keep - paid) >= 1200 ? <p className="hint" data-paycheques>{p.fromPaycheques(money(Math.round(paid / 12), locale, true))}{keep > paid ? ` ${p.atTaxTime(money(keep - paid, locale, true))}` : ''}</p> : null}
        </div>
        <div>
        <h2>{p.perYear}</h2>
        {parts ? <Split locale={locale} parts={parts} list={false} /> : null}
        <table className="sum">
          <tbody>
            <tr><th scope="row">{p.gross}</th><td><Cents value={gross} whole /></td></tr>
            {rows.filter(([, cents]) => cents !== 0).map(([label, cents, part]) => <tr key={label}><th scope="row" data-part={parts ? part : undefined}>{label}</th><td><Cents value={cents} whole /></td></tr>)}
            {complete
              ? <tr><th scope="row" data-part={parts ? 'provincial' : undefined}>{provincialLabel}</th><td><Cents value={-add((a) => a.provincialTax ?? 0)} whole /></td></tr>
              : <tr><th scope="row">{p.noProvincial}</th><td>{p.notYet}</td></tr>}
          </tbody>
          <tfoot><tr><th scope="row" data-part={parts ? 'keep' : undefined}>{p.keep}</th><td><Cents value={keep} whole /></td></tr></tfoot>
        </table>
        {complete ? null : <p className="note">{t.overview.noProvince}</p>}
        {tax.omissions.includes('provincial-basic') ? <p className="note">{t.overview.basicProvince}</p> : null}
        </div>
      </section>

      {curve ? (
        <section>
          <h2>{t.chart.curve}</h2>
          <PayCurve locale={locale} curve={curve} own={own} ownText={names.length > 1 && adult !== null ? names[adult] : undefined} />
          <p className="hint">{t.chart.curveNote}</p>
        </section>
      ) : null}

      <section>
        <h2>{p.perPay}</h2>
        <div className="slips">
        {selected.flatMap(({ pays, i }) => pays.map(({ job, pay }) => (
          <div className="card" key={job.id}>
            <h3>{names.length > 1 ? `${names[i] ?? ''}: ` : ''}{p.jobPay(t.frequency[job.every])}</h3>
            {pay ? (
              <>
                <table className="sum">
                  <tbody>
                    <tr><th scope="row">{t.onboarding.pay}</th><td><Cents value={job.cents} /></td></tr>
                    <tr><th scope="row">{p.federal}</th><td><Cents value={-pay.federalTax} /></td></tr>
                    {pay.provincialTax === null ? null : <tr><th scope="row">{job.province === 'on' ? p.provincial : p.noProvincial}</th><td><Cents value={-pay.provincialTax} /></td></tr>}
                    <tr><th scope="row">{p.cpp}</th><td><Cents value={-(pay.cpp + pay.cpp2 + pay.ei + pay.qpip)} /></td></tr>
                  </tbody>
                  {pay.takeHome === null ? null : <tfoot><tr><th scope="row">{p.takeHome}</th><td><Cents value={pay.takeHome} /></td></tr></tfoot>}
                </table>
                {pay.provincialTax === null ? <p className="note">{p.quebec}</p> : null}
              </>
            ) : <p className="note">{p.otherProvince}</p>}
          </div>
        )))}
        </div>
      </section>

      <div className="slips">
      {selected.map(({ i, result, year, known }) => {
        // Without withholding figures for every job, a refund would be a guess.
        if (!result || result.totalPayable === null || !known) return null;
        if (taxAlreadyTaken(saved.people[i])) return <section className="card" key={i}><h2>{p.refund}{names.length > 1 ? `: ${names[i] ?? ''}` : ''}</h2><p>{p.refundUnknown}</p></section>;
        const refund = year + result.refundableCredits - result.totalPayable + (result.lines.find((l) => l.line === '44800')?.cents ?? 0) + (result.lines.find((l) => l.line === '45000')?.cents ?? 0);
        return (
          <section className="card" key={i}>
            <h2>{p.refund}{names.length > 1 ? `: ${names[i] ?? ''}` : ''}</h2>
            {Math.abs(refund) < 1000 ? <p>{p.even}</p> : <><p>{refund >= 0 ? p.refundLikely : p.owing}</p><p className="big"><Cents value={Math.abs(refund)} whole /></p></>}
            {refund <= -1000 ? <p>{p.setAside}: <strong><Cents value={Math.ceil(-refund / 12)} whole /></strong></p> : null}
            <p className="hint">{p.refundNote}</p>
          </section>
        );
      })}
      </div>

      <details>
        <summary>{p.how}</summary>
        <p>{p.howNote(tax.year)} {tax.provisional ? p.provisional : ''}</p>
        {chosen.map((a, k) => (
          <div key={k}>
            {names.length > 1 ? <h3>{names[adult ?? k]}</h3> : null}
            <table className="sum">
              <tbody>
                {a.lines.filter((l) => l.cents !== 0).map((l) => <tr key={l.line}><th scope="row">{/^\d+$/.test(l.line) ? `${p.line} ${l.line}` : provincialLabel}</th><td><Cents value={l.cents} /></td></tr>)}
              </tbody>
            </table>
          </div>
        ))}
        {tax.omissions.length > 0 ? <><h3>{p.left}</h3><ul>{tax.omissions.map((x) => <li key={x}>{t.omissions[x]}</li>)}</ul></> : null}
      </details>
    </>
  );
}
