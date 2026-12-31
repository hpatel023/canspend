import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Program } from '@charles/data-schema';
import { describe, expect, it } from 'vitest';
import { compareText, draftUpdate, figureChanges, isStale, judge, linkLines, meaningfulText, pageLinks, pagesToWatch, parseRobots, unknownLinks } from './lib/watch.ts';

const record = (id: string): Program =>
  Program.parse(JSON.parse(readFileSync(join(import.meta.dirname, '..', 'data', 'programs', 'ca', `${id}.json`), 'utf8')));
const page = (body: string, modified = '2026-01-20'): string =>
  `<html><nav>Menu</nav><main><h1>Credit</h1>${body}<script>var x=${String(Math.PI)}</script><dt>Date modified:</dt><dd>${modified}</dd></main></html>`;

describe('reading a page', () => {
  it('keeps the facts and ignores menus, scripts and the page date', () => {
    expect(meaningfulText(page('<p>Up to&nbsp;$1,100 &amp; more</p>'))).toBe('Credit\nUp to $1,100 & more');
    expect(meaningfulText(page('<p>Same</p>', '2027-01-20'))).toBe(meaningfulText(page('<p>Same</p>')));
  });
});

describe('looking for new programs', () => {
  const base = 'https://www.canada.ca/en/services/benefits/finder.html';
  const known = record('canada-child-benefit');
  const html = `<a href="/menu">Menu</a><main>
    <a class="x" href="${known.sources[0]?.url ?? ''}#section">Money for children</a>
    <a href="/en/somewhere-else.html">${known.name.en}</a>
    <a href="/en/new-benefit.html?a=1&amp;b=2"><strong>Brand New</strong> Benefit</a>
    <a href='/en/new-benefit.html'>Same page again</a>
    <a href="https://www.ontario.ca/page/ontario-job-grant/">Job grant</a>
    <a href="#top">Top</a> <a href="javascript:alert(1)">Run</a> <a href="mailto:a@b.ca">Email</a>
    <script>document.write('<a href="/en/hidden.html">Hidden</a>')</script></main>`;
  const excluded = [{ id: 'ontario-job-grant', name: 'Ontario Job Grant', jurisdiction: 'on' as const, reason: 'Paid to employers', url: 'https://www.ontario.ca/page/ontario-job-grant', checkedOn: '2026-12-30' }];
  it('reports only links that no record or exclusion covers', () => {
    expect(unknownLinks(pageLinks(html, base), [known], excluded)).toEqual([{ name: 'Brand New Benefit', url: 'https://www.canada.ca/en/new-benefit.html?a=1&b=2' }]);
  });
  it('never keeps scripts, email links or links outside the main part', () => {
    expect(linkLines(pageLinks(html, base))).not.toMatch(/javascript|mailto|Hidden|Menu|Top/);
  });
});

describe('judging a page', () => {
  const state = { readOn: '2026-12-01', changedOn: null };
  it('reports an outage as not checked and keeps the last good date', () => {
    expect(judge('old', { kind: 'not-checked', reason: 'timed out' }, state, '2026-12-30')).toEqual({ outcome: 'not-checked', state });
  });
  it('reports a missing page', () => {
    expect(judge('old', { kind: 'gone', status: 404 }, state, '2026-12-30').outcome).toBe('gone');
  });
  it('keeps the day a change was first seen, and clears it if the page goes back', () => {
    const first = judge('old', { kind: 'page', text: 'new', links: [] }, state, '2026-12-30');
    expect(first).toEqual({ outcome: 'changed', state: { readOn: '2026-12-30', changedOn: '2026-12-30' } });
    expect(judge('old', { kind: 'page', text: 'new', links: [] }, first.state, '2027-01-06').state.changedOn).toBe('2026-12-30');
    expect(judge('old', { kind: 'page', text: 'old', links: [] }, first.state, '2027-01-06').state.changedOn).toBeNull();
  });
  it('is stale only after 90 days without a good read', () => {
    expect(isStale('2026-10-01', '2026-12-30')).toBe(false);
    expect(isStale('2026-09-30', '2026-12-30')).toBe(true);
    expect(isStale(null, '2026-12-30')).toBe(true);
  });
});

describe('drafting an update', () => {
  const before = 'You can claim up to $1,100 a year\nApply online\nLimit $500';
  it('finds amounts that changed inside the same sentence', () => {
    const change = compareText(before, 'You can claim up to $1,150.50 a year\nApply online\nLimit $500');
    expect(figureChanges(change)).toEqual([{ oldCents: 110000, newCents: 115050, line: 'You can claim up to $1,150.50 a year' }]);
  });
  it('leaves reworded or ambiguous lines to a person', () => {
    expect(figureChanges(compareText(before, 'The most you can get is $1,150\nApply online\nLimit $500'))).toEqual([]);
    expect(figureChanges(compareText('Grade 1: $10\nGrade 2: $20', 'Grade 1: $11\nGrade 2: $22'))).toEqual([]);
  });
  it('writes the new amount in a draft, never in a verified record', () => {
    const program = record('personal-support-workers-tax-credit');
    const update = draftUpdate(program, [{ oldCents: 110000, newCents: 115000, line: '' }]);
    expect(update?.draft).toMatchObject({ reviewStatus: 'draft', verifiedOn: null });
    expect(JSON.stringify(update?.draft.amount)).toContain('115000');
    expect(Program.safeParse(update?.draft).success).toBe(true);
    expect(JSON.stringify(program.amount)).toContain('110000');
  });
  it('drafts nothing when the amount is not recorded or has two possible new values', () => {
    const program = record('personal-support-workers-tax-credit');
    expect(draftUpdate(program, [{ oldCents: 5, newCents: 6, line: '' }])).toBeNull();
    expect(draftUpdate(program, [{ oldCents: 110000, newCents: 1, line: '' }, { oldCents: 110000, newCents: 2, line: '' }])).toBeNull();
  });
});

it('watches every source and application page once', () => {
  const program = record('personal-support-workers-tax-credit');
  const pages = pagesToWatch([program, program], []);
  expect(new Set(pages.map((p) => p.url)).size).toBe(pages.length);
  for (const s of program.sources) expect(pages.find((p) => p.url === s.url)?.usedBy).toEqual([program.id]);
});

describe('rules for automated readers', () => {
  const site = parseRobots('User-agent: SomeBot\nDisallow: /\n\nUser-agent: *\nCrawl-delay: 1\nDisallow: /forms/\nAllow: /forms/open\nDisallow: /files/20*-*/gazette*.pdf$ # old\n');
  it('stays out of folders the site closes, and ignores rules meant for another reader', () => {
    expect(site.allows('/forms/t1.pdf')).toBe(false);
    expect(site.allows('/forms/open/t1.html')).toBe(true);
    expect(site.allows('/page/benefits')).toBe(true);
  });
  it('understands wildcards, line ends and the delay between requests', () => {
    expect(site.allows('/files/2026-01/gazette-2.pdf')).toBe(false);
    expect(site.allows('/files/2026-01/gazette-2.pdf.html')).toBe(true);
    expect(site.delaySeconds).toBe(1);
    expect(parseRobots('').allows('/anything')).toBe(true);
  });
});
