'use client';
import { useEffect, useId, useState } from 'react';
import { DISPLAY_KEY, type Display, NORMAL, SIZES, THEMES, readDisplay } from '../lib/display.ts';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { Icon } from './icon.tsx';

/** Colours and text size, on every page. */
export function DisplaySettings({ locale }: { locale: Locale }) {
  const t = MESSAGES[locale].display;
  const id = useId();
  const [now, setNow] = useState<Display>(NORMAL);
  useEffect(() => {
    try {
      setNow(readDisplay(window.localStorage.getItem(DISPLAY_KEY)));
    } catch { /* Storage is blocked: the choice lasts until the page closes. */ }
  }, []);
  const set = (change: Partial<Display>): void => {
    const next = { ...now, ...change };
    setNow(next);
    document.documentElement.dataset.theme = next.theme;
    document.documentElement.dataset.size = next.size;
    try {
      window.localStorage.setItem(DISPLAY_KEY, `${next.theme} ${next.size}`);
    } catch { /* As above. */ }
  };
  const part = <T extends string>(legend: string, name: string, options: readonly T[], labels: Record<T, string>, value: T, onChange: (v: T) => void) => (
    <fieldset className="field">
      <legend>{legend}</legend>
      <div className="choices row">
        {options.map((o) => <label key={o} className="choice"><input type="radio" name={`${id}${name}`} checked={value === o} onChange={() => { onChange(o); }} /><span>{labels[o]}</span></label>)}
      </div>
    </fieldset>
  );
  return (
    <details className="display">
      <summary><Icon name="sun" />{t.title}</summary>
      <div className="split">
        {part(t.theme, 'theme', THEMES, t.themes, now.theme, (theme) => { set({ theme }); })}
        {part(t.size, 'size', SIZES, t.sizes, now.size, (size) => { set({ size }); })}
      </div>
    </details>
  );
}
