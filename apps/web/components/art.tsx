import { BASE } from '../lib/product.ts';

export type ArtName = 'pay' | 'benefits' | 'budget' | 'goals' | 'tax' | 'bills' | 'home' | 'ask' | 'trust' | 'family';
export type Hue = 'sky' | 'sun' | 'mint' | 'violet' | 'coral';
/** The colours take turns, so a row of tiles never reads as one grey block. */
export const HUES: readonly Hue[] = ['sky', 'sun', 'mint', 'violet', 'coral'];
export const hueAt = (i: number): Hue => HUES[i % HUES.length] ?? 'sky';

/** One of the site's own drawings, kept in `public/art`. Decoration only: the words beside it say the same thing. */
export function Art({ name }: { name: ArtName }) {
  const wide = name === 'family';
  // eslint-disable-next-line @next/next/no-img-element -- the site is plain files, so there is no image service to resize it
  return <img className="art" src={`${BASE}/art/${name}.svg`} alt="" width={wide ? 480 : 320} height={wide ? 210 : 240} decoding="async" />;
}

const SKIN = ['#f3c7a5', '#dca071', '#b47a52'] as const;
const LOOKS = {
  maya: { skin: SKIN[1], hair: '#2a1e16', top: '#8b6cff', back: '#e9e3ff', long: true },
  sam: { skin: SKIN[1], hair: '#2a1e16', top: '#2f6bff', back: '#dfe9ff', long: false },
  alex: { skin: SKIN[2], hair: '#1b1b22', top: '#ff7a66', back: '#ffe4de', long: true },
  kid: { skin: SKIN[1], hair: '#5b3a21', top: '#ffc233', back: '#fff0c2', long: false },
  kid2: { skin: SKIN[2], hair: '#2a1e16', top: '#2cc5a7', back: '#d9f5ee', long: false },
  rosa: { skin: SKIN[0], hair: '#c7ccd6', top: '#2cc5a7', back: '#d9f5ee', long: true },
  jean: { skin: SKIN[0], hair: '#aab0bc', top: '#2f6bff', back: '#dfe9ff', long: false },
} as const;
export type Look = keyof typeof LOOKS;

/** A drawn face for one of the made-up people. A visitor's own household gets initials instead, so nothing is assumed about them. */
export function Face({ look }: { look: Look }) {
  const p = LOOKS[look];
  return (
    <svg className="face" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" fill={p.back} />
      {p.long ? <path d="M15 30a17 17 0 0 1 34 0v20H15z" fill={p.hair} /> : null}
      <path d="M8 66c0-13 10-20 24-20s24 7 24 20z" fill={p.top} />
      <rect x="27" y="38" width="10" height="12" rx="4" fill={p.skin} />
      <circle cx="32" cy="28" r="13" fill={p.skin} />
      <path d="M18 28a14 14 0 0 1 28 0c-6 0-10-3-12-7-3 4-8 7-16 7z" fill={p.hair} />
    </svg>
  );
}

/** A row of faces that overlap, as on a shared account. */
export function Faces({ looks }: { looks: readonly Look[] }) {
  return <span className="faces" aria-hidden="true">{looks.map((look) => <Face key={look} look={look} />)}</span>;
}

/** The first letter of a name on a coloured disc. */
export function Initial({ name, n }: { name: string; n: number }) {
  return <span className="who" data-hue={hueAt(n)} aria-hidden="true">{(name.trim()[0] ?? '?').toUpperCase()}</span>;
}
