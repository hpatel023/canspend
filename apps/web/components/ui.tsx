'use client';
import { isDate } from '@charles/budget';
import type { Question } from '@charles/eligibility';
import Link from 'next/link';
import { type ReactNode, useId, useState } from 'react';
import { centsText, money, typedCents } from '../lib/format.ts';
import { toProfile } from '../lib/saved.ts';
import { Art, type ArtName, type Hue } from './art.tsx';
import { Icon, type IconName } from './icon.tsx';
import { useStore } from './store.tsx';

export function Cents({ value, whole = false }: { value: number; whole?: boolean }) {
  const { locale } = useStore();
  return <span className="num">{money(value, locale, whole)}</span>;
}

/** The drawing and the colour that belong to each page of the plan. */
export const PAGE_ART: Record<'pay' | 'benefits' | 'budget' | 'bills' | 'plans' | 'taxes' | 'settings' | 'papers', readonly [ArtName, Hue]> = {
  pay: ['pay', 'sky'], benefits: ['benefits', 'sun'], budget: ['budget', 'mint'], bills: ['bills', 'coral'], plans: ['goals', 'violet'], taxes: ['tax', 'sky'], settings: ['home', 'sky'], papers: ['tax', 'sun'],
};

/** The top of each page of the plan: a drawing, the name and one line on what it is for. */
export function PageHead({ page }: { page: 'pay' | 'benefits' | 'budget' | 'bills' | 'plans' | 'taxes' | 'settings' | 'papers' }) {
  const { t } = useStore();
  return (
    <div className="pagehead" data-hue={PAGE_ART[page][1]}>
      <div><h1>{t[page].title}</h1><p>{t.about[page]}</p></div>
      <Art name={PAGE_ART[page][0]} />
    </div>
  );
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
/** `onBlank` hears about an emptied field, where that differs from zero. */
export function MoneyField({ label, hint, value, onChange, onBlank }: FieldProps & { value: number; onChange: (cents: number) => void; onBlank?: (() => void) | undefined }) {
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
              if (onBlank && e.target.value.trim() === '') onBlank();
              else onChange(next);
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
export function DateField({ label, hint, value, onChange, error, invalid = false }: FieldProps & { value: string; onChange: (date: string) => void; error?: string | null; invalid?: boolean }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? <span className="hint" id={`${id}h`}>{hint}</span> : null}
      <input id={id} type="date" value={value} min="1900-01-01" max="2099-12-31" aria-invalid={invalid || Boolean(error)} aria-describedby={error ? `${id}e` : hint ? `${id}h` : undefined}
        onChange={(e) => { if (e.target.value === '' || isDate(e.target.value)) onChange(e.target.value); }} />
      {error ? <span className="error" id={`${id}e`}>{error}</span> : null}
    </div>
  );
}
export function Select<T extends string>({ label, hint, value, options, onChange, invalid = false }: FieldProps & { invalid?: boolean; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? <span className="hint" id={`${id}h`}>{hint}</span> : null}
      <select id={id} value={value} aria-invalid={invalid} aria-describedby={hint ? `${id}h` : undefined} onChange={(e) => {
        const chosen = options.find(([v]) => v === e.target.value);
        if (chosen) onChange(chosen[0]);
      }}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  );
}
export function Radios<T extends string>({ legend, hint, value, options, onChange, switcher = false }: { legend: ReactNode; hint?: string | undefined; value: T | undefined; options: readonly (readonly [T, string])[]; onChange: (value: T) => void; /** A short row that switches what the page shows, not an answer to a question. */ switcher?: boolean }) {
  const name = useId();
  return (
    <fieldset className={switcher ? 'field switcher' : 'field'} aria-describedby={hint ? `${name}h` : undefined}>
      <legend>{legend}</legend>
      {hint ? <span className="hint" id={`${name}h`}>{hint}</span> : null}
      <div className={options.length <= 3 && options.every(([, text]) => text.length < 28) ? 'choices row' : 'choices'}>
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

/** A large choice with a drawing, a short name and one line of explanation. */
export function Tile({ icon, title, note, checked, onChange, type = 'checkbox', name }: { icon: IconName; title: string; note?: string | undefined; checked: boolean; onChange: (on: boolean) => void; type?: 'checkbox' | 'radio'; name?: string }) {
  return (
    <label className="choice tile">
      <input type={type} name={name} checked={checked} onChange={(e) => { onChange(e.target.checked); }} />
      <Icon name={icon} />
      <span><strong>{title}</strong>{note ? <> <span className="hint">{note}</span></> : null}</span>
    </label>
  );
}

/** Up to this many choices are shown side by side instead of in a menu. */
const FEW = 5;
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
    const choices = (q.choices ?? []).map((c): [string, string] => [c.value, c.label[locale]]);
    if (choices.length <= FEW) return <Radios legend={text} hint={why} value={typeof value === 'string' ? value : unsure ? '' : undefined} options={[...choices, ['', t.common.notSure]]} onChange={(v) => { setUnsure(v === ''); onAnswer(v === '' ? undefined : v); }} />;
    const options: [string, string][] = [['', t.common.choose], ...choices];
    return <Select label={text} hint={why} value={typeof value === 'string' ? value : ''} options={options} onChange={(v) => { onAnswer(v === '' ? undefined : v); }} />;
  }
  if (q.kind === 'money') return <MoneyField label={text} hint={why} value={typeof value === 'number' ? value : 0} onChange={onAnswer} onBlank={() => { onAnswer(undefined); }} />;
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
export function Gate({ children, needsData = true, title }: { children: ReactNode; needsData?: boolean; title?: string }) {
  const { t, locale, loaded, saved, facts, failed } = useStore();
  const top = title === undefined ? null : <h1>{title}</h1>;
  if (!loaded || (needsData && !facts && !failed && saved.ready)) return <>{top}<p role="status" className="wait">{t.common.loading}</p></>;
  // Results need every adult's birth date, which can be missing after a partner is added.
  if (!saved.ready || (needsData && toProfile(saved) === null)) {
    return (
      <>
      {top}
      <div className="card empty">
        <Icon name="overview" />
        <p>{t.common.needStart}</p>
        <p className="actions"><Link className="button" href={`/${locale}/start`}>{t.common.goStart}</Link> <Link className="button second" href={`/${locale}#samples`}>{t.samples.see}</Link></p>
      </div>
      </>
    );
  }
  if (needsData && !facts) return <>{top}<p role="alert" className="note warn">{t.common.failed}</p></>;
  return <>{children}</>;
}
