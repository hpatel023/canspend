'use client';
import { useStore } from './store.tsx';

interface Row {
  id: string;
  name: string;
  hidden?: boolean;
}
/** Moves a row above the one shown before it. Hidden rows in between keep their place. */
export function moveUp<T extends Row>(list: readonly T[], id: string): T[] {
  const at = list.findIndex((x) => x.id === id);
  const row = list[at];
  const to = list.findLastIndex((x, i) => i < at && !x.hidden);
  if (!row || to < 0) return [...list];
  const rest = list.filter((x) => x.id !== id);
  rest.splice(to, 0, row);
  return rest;
}

/** Move and hide buttons for one row. */
export function RowTools<T extends Row>({ list, row, onChange }: { list: readonly T[]; row: T; onChange: (change: (list: readonly T[]) => T[]) => void }) {
  const { t } = useStore();
  const c = t.common;
  const first = list.find((x) => !x.hidden)?.id === row.id;
  return (
    <>
      {first ? null : <button type="button" className="quiet" aria-label={`${c.up}: ${row.name}`} onClick={() => { onChange((l) => moveUp(l, row.id)); }}>{c.up}</button>}
      <button type="button" className="quiet" aria-label={`${c.hide}: ${row.name}`} onClick={() => { onChange((l) => l.map((x) => (x.id === row.id ? { ...x, hidden: true } : x))); }}>{c.hide}</button>
    </>
  );
}

export function HiddenRows<T extends Row>({ list, onChange }: { list: readonly T[]; onChange: (change: (list: readonly T[]) => T[]) => void }) {
  const { t } = useStore();
  const hidden = list.filter((x) => x.hidden);
  if (hidden.length === 0) return null;
  return (
    <details>
      <summary>{t.common.hiddenRows(hidden.length)}</summary>
      <ul className="rows">{hidden.map((x) => <li key={x.id} className="line"><span>{x.name}</span><button type="button" className="quiet" aria-label={`${t.common.showAgain}: ${x.name}`} onClick={() => { onChange((l) => l.map((y) => (y.id === x.id ? { ...y, hidden: false } : y))); }}>{t.common.showAgain}</button></li>)}</ul>
    </details>
  );
}
