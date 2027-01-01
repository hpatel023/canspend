export type Hue = 'sky' | 'sun' | 'mint' | 'violet' | 'coral';
/** Kept in the markup so a later design can tell tiles apart. The white design draws them all alike. */
export const HUES: readonly Hue[] = ['sky', 'sun', 'mint', 'violet', 'coral'];
export const hueAt = (i: number): Hue => HUES[i % HUES.length] ?? 'sky';
