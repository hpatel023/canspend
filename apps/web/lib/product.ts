/** The product name lives only here, so it can be changed in one place. */
export const PRODUCT_NAME = 'CanWealth';
/** Where the code is kept and mistakes can be reported. Anyone can read what is posted there. */
export const REPOSITORY = 'https://github.com/hpatel023/canspend';
/** The folder the site is served from. Empty, except on GitHub Pages. next/link adds it by itself; plain addresses need it. */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
