import { readFileSync, readdirSync } from 'node:fs';
import { assessHousehold, situationOn } from '@charles/eligibility';
import { describe, expect, test } from 'vitest';
import { EVENTS } from '../lib/events.ts';
import { papersFor } from '../lib/papers.ts';
import { groupOf } from '../lib/results.ts';
import { SAMPLES, sampleHousehold } from '../lib/sample.ts';
import { toProfile } from '../lib/saved.ts';
import { programs, tables } from './data.ts';

const TODAY = '2026-12-30';

describe('papers to gather', () => {
  test.each(SAMPLES.map((s) => [s]))('sample %#: each paper is listed once and comes from a likely claim', (sample) => {
    const profile = toProfile(sampleHousehold(sample, 'en', TODAY));
    if (!profile) throw new Error('No profile');
    const all = assessHousehold(programs, situationOn(profile, TODAY, tables));
    const papers = papersFor(all);
    expect(new Set(papers.map((p) => p.item.en)).size).toBe(papers.length);
    expect(papers.filter((p) => p.id.includes('direct deposit')).length).toBeLessThan(2);
    for (const paper of papers) {
      for (const { id } of paper.programs) {
        expect(all.some((a) => a.program.id === id && a.outcome === 'likely' && ['gateway', 'claim', 'tax', 'plan'].includes(groupOf(a)))).toBe(true);
      }
    }
  });
});

test('every program named for a life event is in the checked records', () => {
  const root = new URL('../../../data/programs/', import.meta.url);
  const all = readdirSync(root).filter((d) => /^[a-z]{2}$/.test(d)).flatMap((d) => readdirSync(new URL(`${d}/`, root)).filter((n) => /^[a-z0-9-]+\.json$/.test(n)).map((n) => JSON.parse(readFileSync(new URL(`${d}/${n}`, root), 'utf8')) as { id: string; reviewStatus: string }));
  const known = new Set(all.filter((p) => p.reviewStatus === 'verified' || p.reviewStatus === 'published').map((p) => p.id));
  expect(EVENTS.flatMap((e) => e.programs).filter((id) => !known.has(id))).toEqual([]);
});
