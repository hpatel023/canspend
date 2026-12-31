import { BASE, PRODUCT_NAME } from '../lib/product.ts';
/** Simple line icons, drawn here so that no icon font or outside file is needed. Always beside a text label. */
const PATHS = {
  overview: 'M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-6h4v6',
  pay: 'M3 6.5h18v11H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M6 9.5v0M18 14.5v0',
  benefits: 'M4 11h16v9H4zM3 7.5h18V11H3zM12 7.5V20M12 7.5C8 7.5 7 3.5 9.5 3.5c2 0 2.5 4 2.5 4s.5-4 2.5-4C17 3.5 16 7.5 12 7.5',
  budget: 'M12 3.5a8.5 8.5 0 1 0 8.5 8.5H12zM15.5 3.5a8.5 8.5 0 0 1 5 5h-5z',
  bills: 'M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  plans: 'M4 20V4M4 5h11l-2 3.5 2 3.5H4M19 20h-9',
  taxes: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12.5l2 2 4-4',
  settings: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6M18.5 14.5c1.8.9 3 2.9 3 5.5',
  check: 'M5 12.5 10 17.5 19 7',
  shield: 'M12 3.5 19 6v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 20.5 20.5',
  study: 'M2.5 9.5 12 5l9.5 4.5L12 14zM6.5 11.5V16c3 2.5 8 2.5 11 0v-4.5M21.5 9.5V15',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7',
  menu: 'M4 7h16M4 12h16M4 17h16',
  moon: 'M20 14.2A8.2 8.2 0 1 1 9.8 4a6.6 6.6 0 0 0 10.2 10.2',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  work: 'M3.5 8h17v11.5h-17zM9 8V5h6v3M3.5 13h17M12 12v2.5',
  baby: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M9 10.5v.5M15 10.5v.5M9 14.5c1.5 1.75 4.5 1.75 6 0M12 3.5c-1.5 1-1.5 3 .5 3',
  key: 'M8 11a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M11.5 12.5 20 4M16.5 7.5l3 3M8 15.5v0',
  help: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v0',
  dash: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M8 12h8',
  star: 'm12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z',
  lock: 'M5.5 10.5h13v10h-13zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2',
  papers: 'M8 3.5h8.5L20 7v10.5H8zM16 3.5V7.5h4M4 7v13.5h12M11 11h6M11 14h4',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  ring: 'M12 9a5.75 5.75 0 1 0 0 11.5A5.75 5.75 0 0 0 12 9M9.5 3.5h5L16 6l-4 3-4-3z',
  split: 'M12 20.5V13M12 13 5.5 6.5M12 13l6.5-6.5M5.5 11V6.5H10M14 6.5h4.5V11',
  map: 'M12 3.5a6.5 6.5 0 0 0-6.5 6.5c0 4.5 6.5 10.5 6.5 10.5s6.5-6 6.5-10.5A6.5 6.5 0 0 0 12 3.5M12 7.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5',
  truck: 'M2.5 6.5H14v10H2.5zM14 10h4l3.5 3.5v3H14M7 14.75a2 2 0 1 0 0 4 2 2 0 0 0 0-4M17.5 14.75a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  more: 'M5 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2M19 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2',
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The product mark, the same as the app icon. */
/** The owner's logo: the leaf and the name. One file for a light page and one for a dark page; the styles show the right one. */
export function Logo() {
  /* eslint-disable @next/next/no-img-element -- the site is plain files, so there is no image service to resize it */
  return (
    <span className="logo">
      <img className="logo-light" src={`${BASE}/brand/logo.png`} alt="" width={477} height={132} />
      <img className="logo-dark" src={`${BASE}/brand/logo-dark.png`} alt="" width={477} height={132} />
      <span className="hidden">{PRODUCT_NAME}</span>
    </span>
  );
  /* eslint-enable @next/next/no-img-element */
}
