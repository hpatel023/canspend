import { describe, expect, it } from 'vitest';
import { type Listed, findPrograms } from '../lib/find.ts';

const row = (id: string, name: string, more: Partial<Listed> = {}): Listed => ({ id, name, also: '', type: 'Benefit', from: 'ca', topics: [], ...more });
const LIST = [row('a', 'Aide au loyer', { from: 'on', topics: ['assistance'] }), row('b', 'Prestation dentaire', { also: 'Soins gratuits' }), row('c', 'Crédit d’impôt', { also: 'frais dentaires', topics: ['health'] })];
const ids = (want: Partial<Parameters<typeof findPrograms>[1]>): string[] => findPrograms(LIST, { text: '', from: 'all', topic: 'all', ...want }).map((p) => p.id);

describe('finding a program', () => {
  it('shows everything at first', () => { expect(ids({})).toEqual(['a', 'b', 'c']); });
  it('looks past the name, and puts matches in the name first', () => {
    expect(ids({ text: 'dentaire' })).toEqual(['b', 'c']);
    expect(ids({ text: 'gratuits' })).toEqual(['b']);
  });
  it('ignores accents, capitals and the kind of apostrophe', () => { expect(ids({ text: "CREDIT d'impot" })).toEqual(['c']); });
  it('needs every word', () => { expect(ids({ text: 'dentaire loyer' })).toEqual([]); });
  it('filters by government and by what applies', () => {
    expect(ids({ from: 'on' })).toEqual(['a']);
    expect(ids({ topic: 'health' })).toEqual(['c']);
    expect(ids({ from: 'on', topic: 'health' })).toEqual([]);
  });
});
