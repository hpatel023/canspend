'use client';
import { TOPICS, type TopicId } from '@charles/eligibility';
import Link from 'next/link';
import { useState } from 'react';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { GOVERNMENTS, type Listed, findPrograms } from '../lib/find.ts';
import { Select } from './ui.tsx';

export function ProgramList({ locale, programs }: { locale: Locale; programs: Listed[] }) {
  const t = MESSAGES[locale].programs;
  const [text, setText] = useState('');
  const [from, setFrom] = useState<Listed['from'] | 'all'>('all');
  const [topic, setTopic] = useState<TopicId | 'all'>('all');
  const shown = findPrograms(programs, { text, from, topic });
  const topics = (Object.keys(TOPICS) as TopicId[]).filter((id) => programs.some((p) => p.topics.includes(id)));
  return (
    <>
      <div className="card filters">
        <div className="field">
          <label htmlFor="search">{t.search}</label>
          <span className="hint" id="searchHint">{t.searchHint}</span>
          <input id="search" type="search" autoComplete="off" aria-describedby="searchHint" value={text} onChange={(e) => { setText(e.target.value); }} />
        </div>
        <Select label={t.about} value={topic} options={[['all', t.anything], ...topics.map((id) => [id, TOPICS[id][locale]] as const)]} onChange={setTopic} />
        <Select label={t.from} value={from} options={[['all', t.everywhere], ...GOVERNMENTS.map((g) => [g, t.levels[g]] as const)]} onChange={setFrom} />
      </div>
      <p role="status" className="hint">{shown.length === 0 ? t.noMatch : t.count(shown.length)}</p>
      <ul className="rows tiles">
        {shown.map((p) => <li key={p.id}><Link href={`/${locale}/programs/${p.id}`}>{p.name}</Link><span className="hint">{t.levels[p.from]} · {p.type}</span></li>)}
      </ul>
    </>
  );
}
