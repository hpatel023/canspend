'use client';
import Link from 'next/link';
import { type Paper, papersFor } from '../lib/papers.ts';
import { NextQuestion } from './questions.tsx';
import { useResults, useStore } from './store.tsx';
import { Gate, PageHead } from './ui.tsx';

/** Claims named under a paper before the rest are counted. */
const NAMED = 3;

export function Papers() {
  return (
    <>
      <PageHead page="papers" />
      <Gate><List /></Gate>
    </>
  );
}

function List() {
  const { t, locale, saved, update } = useStore();
  const results = useResults();
  if (!results) return null;
  const x = t.papers;
  const papers = papersFor(results.all);
  const have = papers.filter((p) => saved.papers.includes(p.id)).length;
  const back = <p><Link href={`/${locale}/benefits`}>{x.back}</Link></p>;
  if (papers.length === 0) return <><section className="card"><h2>{x.noneTitle}</h2><p>{x.none}</p><NextQuestion /></section>{back}</>;
  const toggle = (id: string): void => {
    update((s) => ({ ...s, papers: s.papers.includes(id) ? s.papers.filter((p) => p !== id) : [...s.papers, id] }));
  };
  const row = (p: Paper) => (
    <li key={p.id}>
      <label className="paper">
        <input type="checkbox" checked={saved.papers.includes(p.id)} onChange={() => { toggle(p.id); }} />
        <span>
          <strong>{p.item[locale]}</strong>
          <span className="hint">{x.where}: {p.whereToGet[locale]}</span>
          <span className="hint">{x.usedFor}: {p.programs.slice(0, NAMED).map((q) => q.name[locale]).join(', ')}{p.programs.length > NAMED ? ` ${x.others(p.programs.length - NAMED)}` : ''}</span>
        </span>
      </label>
    </li>
  );
  const parts = [[x.need, papers.filter((p) => !p.ifAsked)], [x.ifAsked, papers.filter((p) => p.ifAsked)]] as const;
  return (
    <>
      <section className="card">
        <p><strong>{x.count(have, papers.length)}</strong></p>
        <progress aria-label={x.title} max={papers.length} value={have} />
        <p className="hint">{x.safe}</p>
        <p><button type="button" className="second" onClick={() => { window.print(); }}>{t.benefits.print}</button></p>
      </section>
      {parts.map(([title, list]) => (list.length === 0 ? null : (
        <section key={title} className="card">
          <h2>{title}</h2>
          <ul className="rows">{list.map(row)}</ul>
        </section>
      )))}
      <p className="hint">{x.slips} <Link href={`/${locale}/taxes`}>{t.nav.taxes}</Link></p>
      {back}
    </>
  );
}
