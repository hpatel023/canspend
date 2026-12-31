'use client';
import Link from 'next/link';
import { useState } from 'react';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { type Found, search } from '../lib/search.ts';

/** Results shown before the visitor asks for the rest. */
const FIRST = 12;

export function SearchBox({ locale, entries }: { locale: Locale; entries: Found[] }) {
  const t = MESSAGES[locale].search;
  const [text, setText] = useState('');
  const [all, setAll] = useState(false);
  const found = search(entries, text, t.same);
  const shown = all ? found : found.slice(0, FIRST);
  const type = (next: string): void => { setText(next); setAll(false); };
  const blank = text.trim() === '';
  return (
    <>
      <div className="field searchbox">
        <label htmlFor="search">{t.label}</label>
        <span className="hint" id="searchHint">{t.hint}</span>
        <input id="search" type="search" autoComplete="off" aria-describedby="searchHint" value={text} onChange={(e) => { type(e.target.value); }} />
      </div>
      {blank ? <div className="tries"><span className="hint">{t.tryThese}</span>{t.examples.map((x) => <button key={x} type="button" className="second" onClick={() => { type(x); }}>{x}</button>)}</div> : null}
      <p role="status" className="hint">{blank ? '' : found.length === 0 ? t.none : t.count(found.length)}</p>
      <ul className="rows results">
        {shown.map((f) => (
          <li key={f.href + f.title}><span className="tag">{t.kinds[f.kind]}</span> <Link href={f.href}>{f.title}</Link><br /><span className="hint">{f.text}</span></li>
        ))}
      </ul>
      {shown.length < found.length ? <p><button type="button" className="second" onClick={() => { setAll(true); }}>{t.more(found.length - shown.length)}</button></p> : null}
      {!blank && found.length === 0 ? <p><Link href={`/${locale}/programs`}>{MESSAGES[locale].footer.programs}</Link></p> : null}
    </>
  );
}
