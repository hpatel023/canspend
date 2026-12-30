'use client';
import { QUESTIONS, TOPICS, type TopicId, topicState } from '@charles/eligibility';
import Link from 'next/link';
import { useId, useState } from 'react';
import { adultNames, kidName } from '../lib/people.ts';
import { readSaved } from '../lib/saved.ts';
import { type Asked, readAnswer, writeAnswer } from './questions.tsx';
import { useStore } from './store.tsx';
import { Ask } from './ui.tsx';

const TOPIC_IDS = Object.keys(TOPICS) as TopicId[];

export function Settings() {
  const { t, locale, saved, loaded, update, erase, today } = useStore();
  const s = t.settings;
  const id = useId();
  const [sure, setSure] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!loaded) return <p role="status" className="wait">{t.common.loading}</p>;
  const names = adultNames(saved, t);

  /** The questions of one topic, for each person they are about. */
  const rows = (topic: TopicId): { ask: Asked; whose: string | undefined }[] =>
    QUESTIONS.filter((q) => q.topic === topic).flatMap((q): { ask: Asked; whose: string | undefined }[] => {
      const base = { need: 'question' as const, input: q.input };
      if (q.input.startsWith('child.')) return saved.kids.map((_, child) => ({ ask: { ...base, child }, whose: kidName(saved, child, t) }));
      if (/^(household|family|couple)\./.test(q.input)) return names.some((_, i) => topicState(q, { ...saved.people[i]?.topics, core: true }) === true) ? [{ ask: base, whose: undefined }] : [];
      if (q.input.startsWith('partner.') && names.length === 1) return [];
      return names.flatMap((name, adult) => (topicState(q, { ...saved.people[adult]?.topics, core: true }) === true ? [{ ask: { ...base, adult }, whose: names.length > 1 ? name : undefined }] : []));
    });

  return (
    <>
      <h1>{s.title}</h1>
      <p><Link className="button" href={`/${locale}/start`}>{s.edit}</Link></p>
      {message ? <p role="status" className="note">{message}</p> : null}
      {saved.ready ? (
        <section>
          <h2>{s.answers}</h2>
          <p>{s.answersNote}</p>
          {TOPIC_IDS.map((topic) => {
            const list = rows(topic);
            return list.length === 0 ? null : (
              <details key={topic}>
                <summary>{TOPICS[topic][locale]}</summary>
                {list.map(({ ask, whose }) => {
                  const question = QUESTIONS.find((q) => q.input === ask.input);
                  return question ? <Ask key={JSON.stringify(ask)} question={question} whose={whose} value={readAnswer(saved, ask)} onAnswer={(v) => { update((x) => writeAnswer(x, ask, v)); }} /> : null;
                })}
              </details>
            );
          })}
        </section>
      ) : null}
      <section>
        <h2>{s.copy}</h2>
        <p>{s.copyNote}</p>
        <button type="button" className="second" onClick={() => {
          const url = URL.createObjectURL(new Blob([JSON.stringify(saved, null, 2)], { type: 'application/json' }));
          const link = document.createElement('a');
          link.href = url;
          link.download = `canspend-${today}.json`;
          link.click();
          URL.revokeObjectURL(url);
        }}>{s.copy}</button>
        <div className="field">
          <label htmlFor={id}>{s.restore}</label>
          <input id={id} type="file" accept=".json" onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            void file.text().then((text) => {
              const next = readSaved(text);
              if (next) update(() => next, s.restored);
              setMessage(next ? s.restored : s.badCopy);
            });
          }} />
        </div>
      </section>
      <section>
        <h2>{s.erase}</h2>
        <p>{s.eraseNote}</p>
        <p className="note">{s.sharedDevice}</p>
        {sure
          ? <div className="actions"><button type="button" className="danger" onClick={() => { erase(); setSure(false); setMessage(s.erased); }}>{s.eraseSure}</button><button type="button" className="quiet" onClick={() => { setSure(false); }}>{t.common.back}</button></div>
          : <button type="button" className="second" onClick={() => { setSure(true); }}>{s.erase}</button>}
      </section>
    </>
  );
}
