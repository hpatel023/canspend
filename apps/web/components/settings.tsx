'use client';
import { QUESTIONS, TOPICS, type TopicId, isSensitive, topicState, topicsOn } from '@charles/eligibility';
import Link from 'next/link';
import { useId, useState } from 'react';
import { LIFE, PRIVATE_TOPICS } from '../lib/flow.ts';
import { save } from '../lib/format.ts';
import { adultNames, kidName, replace } from '../lib/people.ts';
import { readSaved, toProfile } from '../lib/saved.ts';
import { Icon, type IconName } from './icon.tsx';
import { type Asked, readAnswer, writeAnswer } from './questions.tsx';
import { useStore } from './store.tsx';
import { Ask, Check, PageHead } from './ui.tsx';


export function Settings() {
  const { t, locale, saved, sample, loaded, update, erase, today } = useStore();
  const s = t.settings;
  const id = useId();
  const [sure, setSure] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!loaded) return <p role="status" className="wait">{t.common.loading}</p>;
  const names = adultNames(saved, t);
  const profile = toProfile(saved);
  // A topic turned down earlier is asked again when a birthday or a child makes it matter.
  const topics = (i: number) => ({ ...(profile?.adults[i] ? topicsOn(profile, profile.adults[i], today) : saved.people[i]?.topics), core: true });

  /** The questions of one topic, for each person they are about. */
  const rows = (topic: TopicId): { ask: Asked; whose: string | undefined }[] =>
    QUESTIONS.filter((q) => q.topic === topic).flatMap((q): { ask: Asked; whose: string | undefined }[] => {
      const agreed = (i: number): boolean => !isSensitive(q) || saved.people[i]?.sensitive === true;
      const base = { need: 'question' as const, input: q.input };
      if (q.input.startsWith('child.')) return !agreed(0) ? [] : saved.kids.map((_, child) => ({ ask: { ...base, child }, whose: kidName(saved, child, t) }));
      if (/^(household|family|couple)\./.test(q.input)) return names.some((_, i) => agreed(i) && topicState(q, topics(i)) !== false) ? [{ ask: base, whose: undefined }] : [];
      if (q.input.startsWith('partner.') && names.length === 1) return [];
      return names.flatMap((name, adult) => (agreed(adult) && topicState(q, topics(adult)) !== false ? [{ ask: { ...base, adult }, whose: names.length > 1 ? name : undefined }] : []));
    });

  // The same parts of life as in the first questions.
  const parts: { id: string; icon: IconName; title: string; topics: readonly TopicId[] }[] = [
    { id: 'core', icon: 'settings', title: TOPICS.core[locale], topics: ['core'] },
    ...LIFE.map((g) => ({ id: g.id, icon: g.icon, title: t.flow.life.groups[g.id][0], topics: g.topics })),
    { id: 'private', icon: 'shield', title: s.privatePart, topics: PRIVATE_TOPICS },
  ];

  return (
    <>
      <PageHead page="settings" />
      {sample ? null : <p><Link className="button" href={`/${locale}/start`}>{s.edit}</Link></p>}
      {message ? <p role="status" className="note">{message}</p> : null}
      {saved.ready ? (
        <section>
          <h2>{s.answers}</h2>
          <p>{s.answersNote}</p>
          <h3>{t.onboarding.sensitiveTitle}</h3>
          <p className="hint">{t.onboarding.sensitiveNote}</p>
          {names.map((name, i) => <Check key={i} label={t.onboarding.sensitiveAgree(name)} checked={saved.people[i]?.sensitive ?? false} onChange={(sensitive) => { update((x) => ({ ...x, people: replace(x.people, i, { sensitive }) })); }} />)}
          <div className="parts">
            {parts.map(({ id: part, icon, title, topics: ids }) => {
              const lists = ids.map((topic) => ({ topic, list: rows(topic) })).filter((x) => x.list.length > 0);
              if (lists.length === 0) return null;
              const asks = lists.flatMap((x) => x.list);
              const done = asks.filter(({ ask }) => readAnswer(saved, ask) !== undefined).length;
              return (
                <section key={part} className="card">
                  <h3><Icon name={icon} />{title}</h3>
                  <p className="hint">{s.answered(done, asks.length)}</p>
                  <progress aria-label={title} max={asks.length} value={done} />
                  {lists.map(({ topic, list }) => (
                    <details key={topic}>
                      <summary>{topic === 'core' ? s.show : TOPICS[topic][locale]}</summary>
                      {list.map(({ ask, whose }) => {
                        const question = QUESTIONS.find((q) => q.input === ask.input);
                        return question ? <Ask key={JSON.stringify(ask)} question={question} whose={whose} value={readAnswer(saved, ask)} onAnswer={(v) => { update((x) => writeAnswer(x, ask, v)); }} /> : null;
                      })}
                    </details>
                  ))}
                </section>
              );
            })}
          </div>
        </section>
      ) : null}
      {sample ? null : <section>
        <h2>{s.copy}</h2>
        <p>{s.copyNote}</p>
        <button type="button" className="second" onClick={() => { save(`canwealth-${today}.json`, 'application/json', JSON.stringify(saved, null, 2)); }}>{s.copy}</button>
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
      </section>}
      {sample ? null : <section>
        <h2>{s.erase}</h2>
        <p>{s.eraseNote}</p>
        <p className="note">{s.sharedDevice}</p>
        {sure
          ? <div className="actions"><button type="button" className="danger" onClick={() => { erase(); setSure(false); setMessage(s.erased); }}>{s.eraseSure}</button><button type="button" className="quiet" onClick={() => { setSure(false); }}>{t.common.back}</button></div>
          : <button type="button" className="second risky" onClick={() => { setSure(true); }}>{s.erase}</button>}
      </section>}
    </>
  );
}
