'use client';
import { useId, useSyncExternalStore } from 'react';
import { type Display, SIZES, THEMES, readDisplay, savedDisplay, setDisplay, watchDisplay } from '../lib/display.ts';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { Icon } from './icon.tsx';

const useDisplay = (): Display => readDisplay(useSyncExternalStore(watchDisplay, savedDisplay, () => ''));

const DARK = '(prefers-color-scheme: dark)';
const watchDevice = (tell: () => void): (() => void) => {
  const query = window.matchMedia(DARK);
  query.addEventListener('change', tell);
  return () => { query.removeEventListener('change', tell); };
};

/** Day or night colours in one press. With `text` it also says which, for the phone menu. */
export function ThemeToggle({ locale, text = false }: { locale: Locale; text?: boolean }) {
  const t = MESSAGES[locale].display;
  const now = useDisplay();
  const deviceDark = useSyncExternalStore(watchDevice, () => window.matchMedia(DARK).matches, () => false);
  const dark = now.theme === 'dark' || (now.theme === 'auto' && deviceDark);
  const label = dark ? t.toLight : t.toDark;
  return (
    <button type="button" className={text ? 'theme wide' : 'theme'} aria-label={text ? undefined : label} title={text ? undefined : label} onClick={() => { setDisplay({ ...now, theme: dark ? 'light' : 'dark' }); }}>
      <Icon name={dark ? 'sun' : 'moon'} />{text ? label : null}
    </button>
  );
}

/** Colours and text size, on every page. */
export function DisplaySettings({ locale }: { locale: Locale }) {
  const t = MESSAGES[locale].display;
  const id = useId();
  const now = useDisplay();
  const set = (change: Partial<Display>): void => { setDisplay({ ...now, ...change }); };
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
