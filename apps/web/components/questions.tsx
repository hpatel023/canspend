'use client';
import { type Missing, QUESTIONS, householdQuestions, isSensitive } from '@charles/eligibility';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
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
  const [blank, setBlank] = useState(false);
  const [moves, setMoves] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  // The answered question leaves the page, so take a keyboard or screen reader to the one that replaces it.
  useEffect(() => {
    if (moves > 0) heading.current?.focus();
  }, [moves]);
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
  if (!next) return consent ?? <h3 ref={heading} tabIndex={-1}>{t.benefits.allAnswered}</h3>;
  const { ask, programs } = next;
  const id = JSON.stringify(ask);
  if (ask.need === 'income') return <p><Link className="button" href={`/${locale}/start`}>{t.benefits.incomeAsk}</Link></p>;
  const question = QUESTIONS.find((q) => q.input === ask.input);
  if (!question) return null;
  const names = adultNames(saved, t);
  const whose = ask.child !== undefined ? kidName(saved, ask.child, t) : ask.adult !== undefined && names.length > 1 && names[ask.adult] !== t.common.you ? names[ask.adult] : undefined;
  const direct = question.kind === 'yesno';
  const shown = programs.slice(0, 2).map((p) => facts?.programs.find((x) => x.id === p)?.name[locale] ?? p);
  const why = t.common.why(new Intl.ListFormat(`${locale}-CA`, { type: programs.length > 2 ? 'unit' : 'conjunction' }).format(shown), Math.max(0, programs.length - 2));
  const move = (): void => {
    setDraft(null);
    setBlank(false);
    setMoves(moves + 1);
  };
  const answer = (value: Value): void => {
    move();
    update((s) => writeAnswer(s, ask, value));
  };
  const skip = (): void => {
    move();
    setSkipped([...skipped, id]);
  };
  const value = draft?.id === id ? draft.value : readAnswer(saved, ask);
  const text = whose ? `${whose}: ${question.text[locale]}` : question.text[locale];
  return (
    <form className="ask" onSubmit={(e) => { e.preventDefault(); if (value === undefined) setBlank(true); else answer(value); }}>
      <p role="status" className="hidden">{moves > 0 ? t.common.nextReady(moves) : ''}</p>
      {direct ? (
        <>
          <h3 ref={heading} tabIndex={-1}>{text}</h3>
          <p className="hint">{why}</p>
          {/* Buttons, not radio buttons: arrow keys must not save an answer. */}
          <div className="answer">
            <button type="button" className="second" onClick={() => { answer(true); }}>{t.common.yes}</button>
            <button type="button" className="second" onClick={() => { answer(false); }}>{t.common.no}</button>
            <button type="button" className="quiet" onClick={skip}>{t.common.notSure}</button>
          </div>
        </>
      ) : (
        <>
          <h3 ref={heading} tabIndex={-1} className="hidden">{text}</h3>
          <Ask key={id} question={question} value={value} whose={whose} why={why} onAnswer={(v) => { setBlank(false); setDraft({ id, value: v }); }} />
          {blank ? <p role="alert" className="error">{t.common.needAnswer}</p> : null}
          <div className="actions">
            <button type="submit">{t.common.save}</button>
            {question.kind === 'choice' ? null : <button type="button" className="second" onClick={() => { answer(0); }}>{question.kind === 'money' ? t.common.zero : t.common.none}</button>}
            <button type="button" className="quiet" onClick={skip}>{t.benefits.skip}</button>
          </div>
        </>
      )}
      {consent}
    </form>
  );
}
