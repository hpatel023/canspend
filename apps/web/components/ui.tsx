'use client';
import { isDate } from '@charles/budget';
import type { Question } from '@charles/eligibility';
import Link from 'next/link';
import { type ReactNode, useId, useState } from 'react';
import { centsText, money, typedCents } from '../lib/format.ts';
import { toProfile } from '../lib/saved.ts';
import { useStore } from './store.tsx';

export function Cents({ value, whole = false }: { value: number; whole?: boolean }) {
  const { locale } = useStore();
  return <span className="num">{money(value, locale, whole)}</span>;
}

/** A wide table that scrolls sideways on a phone. It takes focus so that a keyboard can scroll it. */
export function Scroll({ label, children }: { label: string; children: ReactNode }) {
  return <div className="scroll" role="region" aria-label={label} tabIndex={0}>{children}</div>;
}

/** An official page. Always says that it leaves the site. */
export function Out({ href, children }: { href: string; children: ReactNode }) {
  const { t } = useStore();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children} <span className="hint">({t.common.newTab})</span>
    </a>
  );
}

interface FieldProps {
  label: string;
  hint?: string | undefined;
}
export function MoneyField({ label, hint, value, onChange }: FieldProps & { value: number; onChange: (cents: number) => void }) {
  const { t } = useStore();
  const id = useId();
  const [text, setText] = useState(centsText(value));
  const [last, setLast] = useState(value);
  // Follow a change made elsewhere, such as an undo, without disturbing what is being typed.
  if (last !== value) {
    setLast(value);
    if (typedCents(text) !== value) setText(centsText(value));
  }
  const cents = typedCents(text);
  const bad = cents === null || cents < 0;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? <span className="hint" id={`${id}h`}>{hint}</span> : null}
      <span className="money">
        <span aria-hidden="true">$</span>
        <input id={id} inputMode="decimal" autoComplete="off" value={text} aria-invalid={bad} aria-describedby={`${hint ? `${id}h ` : ''}${bad ? `${id}e` : ''}`.trim() || undefined}
          onChange={(e) => {
            setText(e.target.value);
            const next = typedCents(e.target.value);
            if (next !== null && next >= 0) {
              setLast(next);
              onChange(next);
            }
          }} />
      </span>
      {bad ? <span className="error" id={`${id}e`}>{t.common.badAmount}</span> : null}
    </div>
  );
}
export function TextField({ label, hint, value, onChange, max = 60, numeric = false, error }: FieldProps & { value: string; onChange: (text: string) => void; max?: number; numeric?: boolean; error?: string | null }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? <span className="hint" id={`${id}h`}>{hint}</span> : null}
      <input id={id} value={value} maxLength={max} autoComplete="off" inputMode={numeric ? 'decimal' : 'text'} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}e` : hint ? `${id}h` : undefined} onChange={(e) => { onChange(e.target.value); }} />
      {error ? <span className="error" id={`${id}e`}>{error}</span> : null}
    </div>
  );
}
export function DateField({ label, hint, value, onChange, error }: FieldProps & { value: string; onChange: (date: string) => void; error?: string | null }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? <span className="hint" id={`${id}h`}>{hint}</span> : null}
      <input id={id} type="date" value={value} min="1900-01-01" max="2099-12-31" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}e` : hint ? `${id}h` : undefined}
        onChange={(e) => { if (e.target.value === '' || isDate(e.target.value)) onChange(e.target.value); }} />
      {error ? <span className="error" id={`${id}e`}>{error}</span> : null}
    </div>
  );
}
export function Select<T extends string>({ label, hint, value, options, onChange }: FieldProps & { value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? <span className="hint" id={`${id}h`}>{hint}</span> : null}
      <select id={id} value={value} aria-describedby={hint ? `${id}h` : undefined} onChange={(e) => {
        const chosen = options.find(([v]) => v === e.target.value);
        if (chosen) onChange(chosen[0]);
      }}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  );
}
export function Radios<T extends string>({ legend, hint, value, options, onChange }: { legend: ReactNode; hint?: string | undefined; value: T | undefined; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      {hint ? <span className="hint">{hint}</span> : null}
      <div className={options.length <= 3 ? 'choices row' : 'choices'}>
        {options.map(([v, text]) => (
          <label key={v} className="choice">
            <input type="radio" name={name} checked={value === v} onChange={() => { onChange(v); }} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function Check({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="choice">
      <input type="checkbox" checked={checked} onChange={(e) => { onChange(e.target.checked); }} />
      <span>{label}</span>
    </label>
  );
}

/** One catalogue question. Clearing a number or choosing "Not sure" leaves it unanswered. */
export function Ask({ question: q, value, onAnswer, whose, why }: { question: Question; value: boolean | number | string | undefined; onAnswer: (value: boolean | number | string | undefined) => void; whose?: string | undefined; why?: string | undefined }) {
  const { locale, t } = useStore();
  const [unsure, setUnsure] = useState(false);
  const text = whose ? `${whose}: ${q.text[locale]}` : q.text[locale];
  if (q.kind === 'yesno') {
    const now = value === undefined ? (unsure ? 'unsure' : undefined) : value === true ? 'yes' : 'no';
    return <Radios legend={text} hint={why} value={now} options={[['yes', t.common.yes], ['no', t.common.no], ['unsure', t.common.notSure]]} onChange={(v) => { setUnsure(v === 'unsure'); onAnswer(v === 'unsure' ? undefined : v === 'yes'); }} />;
  }
  if (q.kind === 'choice') {
    const options: [string, string][] = [['', t.common.choose], ...(q.choices ?? []).map((c): [string, string] => [c.value, c.label[locale]])];
    return <Select label={text} hint={why} value={typeof value === 'string' ? value : ''} options={options} onChange={(v) => { onAnswer(v === '' ? undefined : v); }} />;
  }
  if (q.kind === 'money') return <MoneyField label={text} hint={why} value={typeof value === 'number' ? value : 0} onChange={onAnswer} />;
  return <NumberField label={text} hint={why} value={typeof value === 'number' ? value : undefined} onChange={onAnswer} />;
}
export function NumberField({ label, hint, value, onChange }: FieldProps & { value: number | undefined; onChange: (value: number | undefined) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? <span className="hint" id={`${id}h`}>{hint}</span> : null}
      <input id={id} className="short" inputMode="numeric" autoComplete="off" value={value === undefined ? '' : String(value)} aria-describedby={hint ? `${id}h` : undefined} onChange={(e) => {
        const digits = e.target.value.replaceAll(/\D/g, '').slice(0, 7);
        onChange(digits === '' ? undefined : Number(digits));
      }} />
    </div>
  );
}

/** Shows children once the first answers and the program data are ready, and says what is missing otherwise. */
export function Gate({ children, needsData = true }: { children: ReactNode; needsData?: boolean }) {
  const { t, locale, loaded, saved, facts, failed } = useStore();
  if (!loaded || (needsData && !facts && !failed && saved.ready)) return <p role="status" className="wait">{t.common.loading}</p>;
  // Results need every adult's birth date, which can be missing after a partner is added.
  if (!saved.ready || (needsData && toProfile(saved) === null)) {
    return (
      <div className="card">
        <p>{t.common.needStart}</p>
        <p className="actions"><Link className="button" href={`/${locale}/start`}>{t.common.goStart}</Link> <Link className="button second" href={`/${locale}#samples`}>{t.samples.see}</Link></p>
      </div>
    );
  }
  if (needsData && !facts) return <p role="alert" className="note warn">{t.common.failed}</p>;
  return <>{children}</>;
}
