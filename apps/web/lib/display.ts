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
