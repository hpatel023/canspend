'use client';
import { type HouseholdAssessment, ageOn } from '@charles/eligibility';
import Link from 'next/link';
import { amountText } from '../lib/describe.ts';
import { longDate, money } from '../lib/format.ts';
import { papersFor } from '../lib/papers.ts';
import { adultNames, kidName } from '../lib/people.ts';
import { ROUTINE, groupOf, inPlanOrder, kept } from '../lib/results.ts';
import { isCouple } from '../lib/saved.ts';
import { useResults, useStore } from './store.tsx';
import { Gate, Scroll } from './ui.tsx';

/** One page to print and take to a tax preparer or a benefits office. It holds only what is already on the other pages. */
export function Summary() {
  return <Gate><Sheet /></Gate>;
}

function Sheet() {
  const { t, locale, saved, today } = useStore();
  const results = useResults();
  if (!results) return null;
  const x = t.summary;
  const names = adultNames(saved, t);
  const adults = saved.people.slice(0, isCouple(saved) ? 2 : 1);
  const who = (a: HouseholdAssessment): string => (a.subject.child !== undefined ? kidName(saved, a.subject.child, t) : a.program.assessedOn === 'person' && names.length > 1 ? (names[a.subject.adult] ?? '') : '');
  const ordered = inPlanOrder(results.all);
  const claims = ordered.filter((a) => ['gateway', 'claim'].includes(groupOf(a)));
  const onReturn = ordered.filter((a) => groupOf(a) === 'tax' && !ROUTINE.has(a.program.id));
  const have = ordered.filter((a) => ['claimed', 'receiving'].includes(groupOf(a)));
  const toCheck = ordered.filter((a) => groupOf(a) === 'info').length;
  const pay = results.situation.tax ? kept(results.situation.tax, null) : null;
  const papers = papersFor(results.all);
  const table = (title: string, note: string, list: HouseholdAssessment[], head: string, last: (a: HouseholdAssessment) => string) => (list.length === 0 ? null : (
    <section className="card sheet">
      <h2>{title} ({String(list.length)})</h2>
      <p className="hint">{note}</p>
      <Scroll label={title}>
        <table>
          <thead><tr><th scope="col">{x.program}</th><th scope="col">{x.amount}</th><th scope="col">{head}</th></tr></thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.key}>
                <th scope="row">{a.program.name[locale]}{who(a) ? <span className="hint"> · {who(a)}</span> : null}</th>
                <td>{a.value.kind === 'unknown' ? x.varies : amountText(a, locale, t)}</td>
                <td>{last(a)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
    </section>
  ));
  const where = (a: HouseholdAssessment): string => {
    const c = a.program.claim;
    if (!c) return '';
    return [c.submitTo[locale], c.phone].filter(Boolean).join(' · ');
  };
  return (
    <div className="summary">
      <div className="pagehead"><div><h1>{x.title}</h1><p>{x.about}</p></div></div>
      <p className="made">{t.overview.madeFor(adults.map((p) => String(ageOn(p.birthDate, today))), saved.kids.length, t.provinces[saved.province])} {x.madeOn(longDate(today, locale))}</p>
      <p className="actions"><button type="button" onClick={() => { window.print(); }}>{x.print}</button> <Link className="button second" href={`/${locale}/overview`}>{x.back}</Link></p>
      {pay && pay.gross > 0 ? (
        <section className="card sheet">
          <h2>{x.money}</h2>
          <dl className="pairs">
            <div><dt>{x.before}</dt><dd className="num">{money(pay.gross, locale, true)}</dd></div>
            <div><dt>{x.after}{pay.complete ? '' : ` ${x.partly}`}</dt><dd className="num">{money(pay.keep, locale, true)}</dd></div>
          </dl>
        </section>
      ) : null}
      {table(x.claims, x.claimsNote, claims, x.how, where)}
      {table(x.onReturn, x.onReturnNote, onReturn, x.form, (a) => a.program.claim?.forms.map((f) => f.number).join(', ') ?? '')}
      {table(x.have, x.haveNote, have, x.how, where)}
      {claims.length + onReturn.length + have.length === 0 ? <section className="card"><p>{x.none}</p></section> : null}
      {toCheck > 0 ? <p>{x.toCheck(toCheck)} <Link href={`/${locale}/benefits`}>{x.answer}</Link></p> : null}
      {papers.length > 0 ? (
        <section className="card sheet">
          <h2>{t.papers.title} ({String(papers.length)})</h2>
          <ul className="tobring">{papers.map((p) => <li key={p.id}><span className="tick" aria-hidden="true" /><span>{p.item[locale]}<span className="hint"> · {p.whereToGet[locale]}</span></span></li>)}</ul>
        </section>
      ) : null}
      <p className="note">{x.note}</p>
    </div>
  );
}
