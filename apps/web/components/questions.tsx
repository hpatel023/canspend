'use client';
import { type Missing, QUESTIONS, householdQuestions, isSensitive } from '@charles/eligibility';
import Link from 'next/link';
import { useState } from 'react';
import { adultNames, kidName, replace } from '../lib/people.ts';
import type { Saved } from '../lib/saved.ts';
import { useResults, useStore } from './store.tsx';
import { Ask } from './ui.tsx';

type Value = boolean | number | string | undefined;
export type Asked = Extract<Missing, { need: 'question' }>;

export function readAnswer(s: Saved, { input, adult, child }: Asked): Value {
  if (child !== undefined) return s.kids[child]?.answers[input];
  return adult === undefined ? s.answers[input] : s.people[adult]?.answers[input];
}
export function writeAnswer(s: Saved, { input, adult, child }: Asked, value: Value): Saved {
  if (child !== undefined) return { ...s, kids: replace(s.kids, child, { answers: { ...s.kids[child]?.answers, [input]: value } }) };
  if (adult === undefined) return { ...s, answers: { ...s.answers, [input]: value } };
  return { ...s, people: replace(s.people, adult, { answers: { ...s.people[adult]?.answers, [input]: value } }) };
}

/** One question at a time: the one that could settle the most programs. */
export function NextQuestion() {
  const { t, locale, saved, update, facts } = useStore();
  const results = useResults();
  const [skipped, setSkipped] = useState<string[]>([]);
  const [draft, setDraft] = useState<{ id: string; value: Value } | null>(null);
  if (!results) return null;
  const open = householdQuestions(results.all).filter((q) => !skipped.includes(JSON.stringify(q.ask)));
  /** The adults whose agreement a sensitive question needs. */
  const mustAgree = (ask: Missing): boolean => {
    const question = ask.need === 'question' ? QUESTIONS.find((q) => q.input === ask.input) : undefined;
    if (ask.need !== 'question' || !question || !isSensitive(question)) return false;
    return ask.adult === undefined ? !saved.people[0]?.sensitive : !saved.people[ask.adult]?.sensitive;
  };
  const next = open.find((q) => !mustAgree(q.ask));
  const consent = !open.some((q) => mustAgree(q.ask)) ? null : <p className="hint">{t.benefits.sensitiveAsk} <Link href={`/${locale}/settings`}>{t.benefits.sensitiveOpen}</Link></p>;
  if (!next) return consent ?? <p>{t.benefits.allAnswered}</p>;
  const { ask, programs } = next;
  const id = JSON.stringify(ask);
  if (ask.need === 'income') return <p><Link className="button" href={`/${locale}/start`}>{t.benefits.incomeAsk}</Link></p>;
  const question = QUESTIONS.find((q) => q.input === ask.input);
  if (!question) return null;
  const names = adultNames(saved, t);
  const whose = ask.child !== undefined ? kidName(saved, ask.child, t) : ask.adult !== undefined && names.length > 1 ? names[ask.adult] : undefined;
  const direct = question.kind === 'yesno';
  const shown = programs.slice(0, 2).map((p) => facts?.programs.find((x) => x.id === p)?.name[locale] ?? p);
  const why = t.common.why(new Intl.ListFormat(`${locale}-CA`, { type: programs.length > 2 ? 'unit' : 'conjunction' }).format(shown), Math.max(0, programs.length - 2));
  const answer = (value: Value): void => {
    setDraft(null);
    update((s) => writeAnswer(s, ask, value));
  };
  const value = draft?.id === id ? draft.value : readAnswer(saved, ask);
  return (
    <form className="ask" onSubmit={(e) => { e.preventDefault(); answer(value ?? (question.kind === 'choice' ? undefined : 0)); }}>
      <Ask key={id} question={question} value={value} whose={whose} why={why} onAnswer={(v) => { if (direct && v === undefined) setSkipped([...skipped, id]); else if (direct) answer(v); else setDraft({ id, value: v }); }} />
      <div className="actions">
        {direct ? null : <button type="submit">{t.common.save}</button>}
        <button type="button" className="quiet" onClick={() => { setDraft(null); setSkipped([...skipped, id]); }}>{t.benefits.skip}</button>
      </div>
      {consent}
    </form>
  );
}
