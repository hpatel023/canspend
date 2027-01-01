'use client';
import { useSyncExternalStore } from 'react';
import { longDate } from '../lib/format.ts';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { localDate } from './store.tsx';

export interface Coming { id: string; name: string; dates: readonly string[] }

const never = (): (() => void) => () => undefined;

/** The next date of each payment and deadline. Worked out from today's date in the browser, so the list stays right between two builds of the site. */
export function ComingDates({ locale, items, built }: { locale: Locale; items: readonly Coming[]; built: string }) {
  const b = MESSAGES[locale].home.board;
  const today = useSyncExternalStore(never, localDate, () => built);
  const rows = items
    .flatMap((x) => { const next = x.dates.find((d) => d >= today); return next ? [{ id: x.id, name: x.name, date: next }] : []; })
    .sort((x, y) => x.date.localeCompare(y.date))
    .slice(0, 8);
  if (rows.length === 0) return <p className="hint">{b.none}</p>;
  return (
    <table className="rates">
      <caption className="hidden">{b.dates}</caption>
      <thead><tr><th scope="col">{b.what}</th><th scope="col">{b.when}</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}><th scope="row">{r.name}</th><td className="num">{longDate(r.date, locale)}</td></tr>)}</tbody>
    </table>
  );
}
