import { describe, expect, it } from 'vitest';
import { readDisplay } from '../lib/display.ts';
import { type Found, search, shortForm } from '../lib/search.ts';

const row = (title: string, change: Partial<Found> = {}): Found => ({ kind: 'program', title, text: '', href: title, more: '', ...change });
const ALL = [row('Canada child benefit'), row('Ontario Works', { more: 'rent help' }), row('I lost my job or hours', { kind: 'event', more: 'laid off EI' }), row('Their rights', { text: 'about a job' })];
const titles = (text: string): string[] => search(ALL, text).map((f) => f.title);

describe('site search', () => {
  it('shows nothing until something is typed', () => { expect(titles('  ')).toEqual([]); });
  it('finds a program by its short form', () => {
    expect(shortForm('Prestation canadienne pour les enfants')).toBe('pce');
    expect(titles('ccb')).toEqual(['Canada child benefit']);
  });
  it('finds everyday words that are not in the title, and never the middle of a word', () => { expect(titles('ei')).toEqual(['I lost my job or hours']); });
  it('puts matches in the title before matches in the text', () => { expect(titles('job')).toEqual(['I lost my job or hours', 'Their rights']); });
  it('swaps an everyday word for the official one', () => { expect(search(ALL, 'kids', { kids: 'child' }).map((f) => f.title)).toEqual(['Canada child benefit']); });
  it('needs every word', () => { expect(titles('rent job')).toEqual([]); });
});

it('an unknown display choice falls back to normal', () => {
  expect(readDisplay('dark larger')).toEqual({ theme: 'dark', size: 'larger' });
  expect(readDisplay('<b> 9')).toEqual({ theme: 'auto', size: 'normal' });
  expect(readDisplay(null)).toEqual({ theme: 'auto', size: 'normal' });
});
