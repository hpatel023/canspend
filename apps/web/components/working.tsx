'use client';
import { type Explanation, type HouseholdAssessment, type Working, explainAmount } from '@charles/eligibility';
import { valueText, wordsFor } from '../lib/describe.ts';
import { money, percentText } from '../lib/format.ts';
import type { Locale, Messages } from '../lib/i18n.ts';
import { useStore } from './store.tsx';

const join = (parts: readonly number[], sign: string, locale: Locale): string => parts.map((p) => money(p, locale)).join(` ${sign} `);
function left(w: Working, locale: Locale, t: Messages): string {
  const b = t.benefits;
  switch (w.op) {
    case 'add': return join(w.parts, '+', locale);
    case 'subtract': return join(w.parts, '−', locale);
    case 'smallest': return b.smallest(w.parts.map((p) => money(p, locale)).join(', '));
    case 'largest': return b.largest(w.parts.map((p) => money(p, locale)).join(', '));
    case 'rate': return b.rateOf(`${percentText(w.rate).replace('.', locale === 'fr' ? ',' : '.')}${locale === 'fr' ? ' ' : ''}%`, money(w.of, locale));
    case 'count': return `${money(w.of, locale)} × ${String(w.count)} (${wordsFor(w.input, locale)})`;
    case 'bands': return b.bandsOf(money(w.each, locale), money(w.size, locale), money(w.of, locale));
    case 'half': return b.halfOf(money(w.of, locale));
  }
}

const shownValue = (u: Explanation['used'][number], locale: Locale, t: Messages): string => valueText(u.input, u.money && typeof u.value === 'number' ? { cents: u.value } : u.value, locale, t);

/** The answers and steps behind a calculated amount. */
export function HowAmount({ a }: { a: HouseholdAssessment }) {
  const { t, locale } = useStore();
  const b = t.benefits;
  const how = explainAmount(a);
  if (!how) return null;
  return (
    <>
      {how.used.length > 0 ? <><h5>{b.used}</h5><ul className="small">{how.used.map((u) => <li key={u.input}>{wordsFor(u.input, locale).replace(/([^?])$/, locale === 'fr' ? '$1 :' : '$1:')} <strong>{shownValue(u, locale, t)}</strong></li>)}</ul></> : null}
      {how.steps.length > 0 ? <><h5>{b.working}</h5><ol className="small">{how.steps.map((w, i) => <li key={i}>{left(w, locale, t)} = <strong>{money(w.cents, locale)}</strong></li>)}</ol></> : <p className="small">{b.flat}</p>}
    </>
  );
}
