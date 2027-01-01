import { money } from '../lib/format.ts';
import type { Locale } from '../lib/i18n.ts';

export interface Part {
  id: 'keep' | 'federal' | 'provincial' | 'cpp';
  label: string;
  cents: number;
}

/** One bar that shows where a year's pay goes. Every amount is also written out, in this list or in a table beside it (`list` off), so nothing depends on colour. */
/** `zero` keeps the list when every part is nothing, for a place where $0 is an answer and not a gap. */
export function Split({ parts, locale, list = true, zero = false }: { parts: readonly Part[]; locale: Locale; list?: boolean; zero?: boolean }) {
  const total = parts.reduce((n, p) => n + p.cents, 0);
  if (parts.some((p) => p.cents < 0) || (total <= 0 && !zero)) return null;
  const share = (p: Part): string => new Intl.NumberFormat(`${locale}-CA`, { style: 'percent', maximumFractionDigits: 0 }).format(p.cents / total);
  return (
    <div className="split">
      <div className="bar" aria-hidden="true" hidden={total <= 0}>
        {parts.filter((p) => p.cents > 0).map((p) => <span key={p.id} data-part={p.id} title={`${p.label}: ${money(p.cents, locale, true)}`} style={{ flexGrow: p.cents }} />)}
      </div>
      {list ? <ul>
        {parts.map((p) => <li key={p.id} data-part={p.id}><span>{p.label}</span> <strong className="num">{money(p.cents, locale, true)}</strong> {total > 0 ? <span className="hint num">{share(p)}</span> : null}</li>)}
      </ul> : null}
    </div>
  );
}
