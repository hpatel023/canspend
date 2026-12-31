'use client';
import type { Rule } from '@charles/data-schema';
import { type Answer, evaluate } from '@charles/eligibility';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { typedCents } from '../lib/format.ts';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import type { Asked } from '../lib/short-check.ts';

/** Asks what the rules still need, one question at a time, and stops as soon as the result is settled. */
export function ShortCheckRun({ locale, rule, questions }: { locale: Locale; rule: Rule; questions: Asked[] }) {
  const t = MESSAGES[locale];
  const s = t.shortCheck;
  const id = useId();
  const top = useRef<HTMLHeadingElement>(null);
  /** Undefined: not sure. */
  const [given, setGiven] = useState<{ input: string; answer: Answer | undefined }[]>([]);
  const [text, setText] = useState('');
  const verdict = evaluate(rule, Object.fromEntries(given.map((g) => [g.input, g.answer])));
  const next = verdict.truth === 'unknown' ? questions.find((q) => verdict.missing.includes(q.input) && !given.some((g) => g.input === q.input)) : undefined;
  useEffect(() => { top.current?.focus(); }, [given.length]);
  const answer = (value: Answer | undefined): void => {
    if (!next) return;
    setGiven([...given, { input: next.input, answer: value }]);
    setText('');
  };
  const back = (): void => { setGiven(given.slice(0, -1)); setText(''); };
  const bar = given.length > 0 ? <p className="actions"><button type="button" className="quiet" onClick={back}>{t.common.back}</button><button type="button" className="quiet" onClick={() => { setGiven([]); setText(''); }}>{s.again}</button></p> : null;

  if (!next) {
    const unsure = questions.filter((q) => verdict.missing.includes(q.input));
    const result = verdict.truth === 'true' ? 'likely' : verdict.truth === 'false' ? 'no' : unsure.length > 0 ? 'unsure' : 'decides';
    return (
      <>
        <h3 ref={top} tabIndex={-1} className={`result ${result}`}>{s.results[result][0]}</h3>
        <p>{s.results[result][1]}</p>
        {result === 'unsure' ? <ul>{unsure.map((q) => <li key={q.input}>{q.text[locale]}</li>)}</ul> : null}
        <p><Link className="button second" href={`/${locale}/start`}>{t.programs.check}</Link></p>
        {bar}
      </>
    );
  }
  const typed = next.kind === 'money' ? typedCents(text) : /^\d{1,7}$/.test(text.trim()) ? Number(text.trim()) : null;
  const ok = text.trim() !== '' && typed !== null && typed >= 0;
  const options: [string, Answer][] = next.kind === 'yesno' ? [[t.common.yes, true], [t.common.no, false]] : (next.choices ?? []).map((c) => [c.label[locale], c.value]);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) answer(typed); }}>
      <p className="hint">{s.at(given.length + 1, questions.length)}</p>
      <h3 ref={top} tabIndex={-1} id={`${id}q`}>{next.text[locale]}</h3>
      {next.kind === 'money' || next.kind === 'number' ? (
        <div className="field">
          <span className="money">{next.kind === 'money' ? <span aria-hidden="true">$</span> : null}<input aria-labelledby={`${id}q`} inputMode={next.kind === 'money' ? 'decimal' : 'numeric'} autoComplete="off" value={text} onChange={(e) => { setText(e.target.value); }} /></span>
        </div>
      ) : null}
      <div className={options.length > 3 ? 'options many' : 'options'} role="group" aria-labelledby={`${id}q`}>
        {options.length === 0 ? <button type="submit" disabled={!ok}>{t.common.next}</button> : options.map(([label, value]) => <button key={label} type="button" className="second" onClick={() => { answer(value); }}>{label}</button>)}
        <button type="button" className="quiet" onClick={() => { answer(undefined); }}>{t.common.notSure}</button>
      </div>
      {bar}
    </form>
  );
}
