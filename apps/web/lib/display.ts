/** How this device shows the site. Nothing here says anything about the person. */
export const DISPLAY_KEY = 'canspend-display';
export const THEMES = ['auto', 'light', 'dark'] as const;
export const SIZES = ['normal', 'large', 'larger'] as const;
export interface Display { theme: (typeof THEMES)[number]; size: (typeof SIZES)[number] }
export const NORMAL: Display = { theme: 'auto', size: 'normal' };

export function readDisplay(text: string | null): Display {
  const [theme, size] = (text ?? '').split(' ');
  return { theme: THEMES.find((x) => x === theme) ?? 'auto', size: SIZES.find((x) => x === size) ?? 'normal' };
}

/** Runs before the page is drawn, so a dark page never flashes white. The style sheet ignores any value it does not know. */
export const DISPLAY_SCRIPT = `try{var d=(localStorage.getItem('${DISPLAY_KEY}')||'').split(' ');if(d[1]){document.documentElement.dataset.theme=d[0];document.documentElement.dataset.size=d[1]}}catch(e){}`;

const watchers = new Set<() => void>();
/** The choice when the browser refuses to store it: it lasts until the page closes. */
let held: string | null = null;
const tellAll = (): void => { watchers.forEach((tell) => { tell(); }); };

/** Lets every control that shows the choice (the header switch and the settings at the foot) change together. */
export const watchDisplay = (tell: () => void): (() => void) => {
  watchers.add(tell);
  return () => { watchers.delete(tell); };
};

export function savedDisplay(): string {
  if (held !== null) return held;
  try {
    return window.localStorage.getItem(DISPLAY_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setDisplay(next: Display): void {
  const text = `${next.theme} ${next.size}`;
  document.documentElement.dataset.theme = next.theme;
  document.documentElement.dataset.size = next.size;
  try {
    window.localStorage.setItem(DISPLAY_KEY, text);
    held = null;
  } catch {
    held = text;
  }
  tellAll();
}

/** Back to the device's own colours and the normal size. Throws if the browser refuses, so the caller can say so. */
export function forgetDisplay(): void {
  held = null;
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.size;
  try {
    window.localStorage.removeItem(DISPLAY_KEY);
  } finally {
    tellAll();
  }
}
