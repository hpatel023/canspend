'use client';
import { type ReactNode, useId, useState, useSyncExternalStore } from 'react';
import { localDate } from './store.tsx';

const never = (): (() => void) => () => undefined;

/** One year's figures at a time. It opens on today's year in the browser, so the page is right on January 1 even before the site is rebuilt. */
export function YearPick({ years, built, titles, label, note, panels }: { years: readonly number[]; built: string; titles: readonly string[]; label: string; note: string; panels: readonly ReactNode[] }) {
  const id = useId();
  const today = useSyncExternalStore(never, localDate, () => built);
  const [picked, setPicked] = useState<number | null>(null);
  const now = Number(today.slice(0, 4));
  const year = picked ?? (years.includes(now) ? now : years.at(-1) ?? now);
  const at = Math.max(0, years.indexOf(year));
  return (
    <>
      <div className="year-head">
        <h2 id={`${id}h`}>{titles[at]}</h2>
        {years.length > 1 ? (
          <fieldset className="switcher">
            <legend className="hidden">{label}</legend>
            <div className="choices row">
              {years.map((y) => <label key={y} className="choice"><input type="radio" name={`${id}y`} checked={y === year} onChange={() => { setPicked(y); }} /><span>{y}</span></label>)}
            </div>
          </fieldset>
        ) : null}
      </div>
      <p>{note}</p>
      <div className="year-panel" data-year={year}>{panels[at]}</div>
    </>
  );
}
