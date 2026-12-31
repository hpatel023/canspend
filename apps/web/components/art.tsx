export type Hue = 'sky' | 'sun' | 'mint' | 'violet' | 'coral';
/** Kept in the markup so a later design can tell tiles apart. The white design draws them all alike. */
export const HUES: readonly Hue[] = ['sky', 'sun', 'mint', 'violet', 'coral'];
export const hueAt = (i: number): Hue => HUES[i % HUES.length] ?? 'sky';

/** The first letter of a name on a disc, as a bank shows the holders of an account. */
export function Initial({ name, n }: { name: string; n: number }) {
  return <span className="who" data-hue={hueAt(n)} aria-hidden="true">{(name.trim()[0] ?? '?').toUpperCase()}</span>;
}

/** A row of initials for the made-up people of a sample household. */
export function Initials({ letters }: { letters: readonly string[] }) {
  return <span className="faces" aria-hidden="true">{letters.map((letter, i) => <Initial key={String(i)} name={letter} n={i} />)}</span>;
}
