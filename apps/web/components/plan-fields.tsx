'use client';
import type { Planning } from '@charles/data-schema';
import { useState } from 'react';
import { longDate, percentText, rateFromPercent } from '../lib/format.ts';
import { useStore } from './store.tsx';
import { Out, TextField } from './ui.tsx';

const zero = (text: string): string | null => (text.trim() === '' ? '0' : rateFromPercent(text));
/** The engines refuse numbers that cannot work, such as a payment below the interest. The page then asks for other numbers. */
export function attempt<T>(work: () => T): T | null {
  try {
    return work();
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

export function RateField({ label, value, onChange }: { label: string; value: string; onChange: (rate: string) => void }) {
  const { t } = useStore();
  const [text, setText] = useState(percentText(value));
  return <TextField label={label} value={text} max={8} numeric error={zero(text) === null ? t.common.badRate : null} onChange={(next) => { setText(next); const rate = zero(next); if (rate !== null) onChange(rate); }} />;
}

/** The official pages a calculator takes its rules from, with the day each was read. */
export function Rules({ group }: { group: keyof Planning }) {
  const { t, locale, facts } = useStore();
  const sources = facts?.planning[group].sources ?? [];
  return sources.length === 0 ? null : (
    <details>
      <summary>{t.plans.rules}</summary>
      <ul>{sources.map((s) => <li key={s.url.en}><Out href={s.url[locale]}>{s.title[locale]}</Out> <span className="hint">{t.plans.rulesRead(longDate(s.checkedOn, locale))}</span></li>)}</ul>
    </details>
  );
}
