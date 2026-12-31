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
  arrow: 'M5 12h14M13 6l6 6-6 6',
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
export function Mark() {
  return (
    <svg className="mark-logo" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <rect width="512" height="512" rx="112" fill="#2647c8" />
      <path d="M340 184a112 112 0 1 0 0 144" fill="none" stroke="#fff" strokeWidth="46" strokeLinecap="round" />
      <circle cx="348" cy="256" r="30" fill="#ffc14d" />
    </svg>
  );
}
