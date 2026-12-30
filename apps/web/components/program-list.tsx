'use client';
import Link from 'next/link';
import { useState } from 'react';
import { type Locale, MESSAGES } from '../lib/i18n.ts';

const plain = (text: string): string => text.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase();

export function ProgramList({ locale, programs }: { locale: Locale; programs: { id: string; name: string; former: string; type: string }[] }) {
  const t = MESSAGES[locale].programs;
  const [text, setText] = useState('');
  const words = plain(text).split(/\s+/);
  const shown = programs.filter((p) => { const all = plain(`${p.name} ${p.former}`); return words.every((w) => all.includes(w)); });
  return (
    <>
      <div className="field">
        <label htmlFor="search">{t.search}</label>
        <input id="search" type="search" autoComplete="off" value={text} onChange={(e) => { setText(e.target.value); }} />
      </div>
      <p role="status" className="hint">{shown.length === 0 ? t.noMatch : t.count(shown.length)}</p>
      <ul className="rows">
        {shown.map((p) => <li key={p.id}><Link href={`/${locale}/programs/${p.id}`}>{p.name}</Link><br /><span className="hint">{p.type}</span></li>)}
      </ul>
    </>
  );
}
