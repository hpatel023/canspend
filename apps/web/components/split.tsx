import { money } from '../lib/format.ts';
import type { Locale } from '../lib/i18n.ts';

export interface Part {
  id: 'keep' | 'federal' | 'provincial' | 'cpp';
  label: string;
  cents: number;
}

/** One bar that shows where a year's pay goes. Every amount is also written out, in this list or in a table beside it (`list` off), so nothing depends on colour. */
export function Split({ parts, locale, list = true }: { parts: readonly Part[]; locale: Locale; list?: boolean }) {
  const total = parts.reduce((n, p) => n + p.cents, 0);
  if (total <= 0 || parts.some((p) => p.cents < 0)) return null;
  const share = (p: Part): string => new Intl.NumberFormat(`${locale}-CA`, { style: 'percent', maximumFractionDigits: 0 }).format(p.cents / total);
  return (
    <div className="split">
      <div className="bar" aria-hidden="true">
        {parts.filter((p) => p.cents > 0).map((p) => <span key={p.id} data-part={p.id} title={`${p.label}: ${money(p.cents, locale, true)}`} style={{ flexGrow: p.cents }} />)}
      </div>
      {list ? <ul>
        {parts.map((p) => <li key={p.id} data-part={p.id}><span>{p.label}</span> <strong className="num">{money(p.cents, locale, true)}</strong> <span className="hint num">{share(p)}</span></li>)}
      </ul> : null}
    </div>
  );
}
