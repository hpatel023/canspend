import { createHash } from 'node:crypto';
import type { Excluded, KeyDate, Planning, Program, TaxYear } from '@charles/data-schema';

const mainPart = (html: string): string => /<main\b[\s\S]*?<\/main>/i.exec(html)?.[0] ?? html;

/** The part of a page a reader sees, one line per block. Page dates are dropped: they change without the facts changing. */
export function meaningfulText(html: string): string {
  return mainPart(html)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|nav|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/?(p|div|li|ul|ol|h[1-6]|tr|td|th|table|br|dt|dd|section|summary|details|pre)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:nbsp|#160|#xa0);/gi, ' ')
    .replace(/&#(\d+);/g, (whole, code: string) => (Number(code) <= 0x10ffff ? String.fromCodePoint(Number(code)) : whole))
    .replace(/&(?:rsquo|lsquo|apos);/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line !== '' && !/^(date modified:?|page details)?\s*(\d{4}-\d{2}-\d{2})?$/i.test(line))
    .join('\n');
}

export interface PageLink {
  name: string;
  url: string;
}

/** Two addresses for the same page: ignores the section, query, letter case, "www." and a trailing slash. */
const sameAddress = (url: string): string => url.replace(/[?#].*$/, '').replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '').toLowerCase();
const sameName = (name: string): string => name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Links in the main part of a page, once each. The page is untrusted, so names are cut short and only web addresses are kept. */
export function pageLinks(html: string, base: string): PageLink[] {
  const found = new Map<string, PageLink>();
  const main = mainPart(html).replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|nav|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ');
  for (const [, quoted, body] of main.matchAll(/<a\b[^>]*?\bhref\s*=\s*("[^"]*"|'[^']*')[^>]*>([\s\S]*?)<\/a>/gi)) {
    const name = meaningfulText(body ?? '').replace(/\s+/g, ' ').slice(0, 160);
    const href = (quoted ?? '').slice(1, -1).trim().replace(/&amp;/g, '&');
    if (name === '' || !URL.canParse(href, base)) continue;
    const url = new URL(href, base);
    url.hash = '';
    if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;
    const key = sameAddress(url.href);
    if (key !== sameAddress(base) && !found.has(key)) found.set(key, { name, url: url.href });
  }
  return [...found.values()];
}

/** Links that no catalogue record or exclusion covers, by address or by name. A person decides whether each one is a program. */
export function unknownLinks(links: readonly PageLink[], programs: readonly Program[], excluded: Excluded): PageLink[] {
  const addresses = new Set<string>();
  const names = new Set<string>();
  for (const p of programs) {
    for (const s of p.sources) addresses.add(sameAddress(s.url));
    if (p.claim) for (const u of [p.claim.applyUrl, ...p.claim.forms.map((f) => f.pageUrl)]) addresses.add(sameAddress(u));
    for (const n of [p.name.en, p.name.fr]) names.add(sameName(n));
  }
  for (const e of excluded) {
    addresses.add(sameAddress(e.url));
    names.add(sameName(e.name));
  }
  return links.filter((l) => !addresses.has(sameAddress(l.url)) && !names.has(sameName(l.name)));
}

/** Links on a list page as text, so that a new or removed link shows as a changed line. */
export const linkLines = (links: readonly PageLink[]): string => links.map((l) => `${l.name} | ${l.url}`).sort().join('\n');

export const pageKey = (url: string): string => createHash('sha256').update(url).digest('hex').slice(0, 16);

export interface TextChange {
  removed: string[];
  added: string[];
}

/** Lines that are only in the old text, and lines that are only in the new one. */
export function compareText(before: string, after: string): TextChange {
  const only = (from: string, other: string): string[] => {
    const left = new Map<string, number>();
    for (const line of other.split('\n')) left.set(line, (left.get(line) ?? 0) + 1);
    return from.split('\n').filter((line) => {
      const count = left.get(line) ?? 0;
      if (count > 0) left.set(line, count - 1);
      return line !== '' && count === 0;
    });
  };
  return { removed: only(before, after), added: only(after, before) };
}

export interface FigureChange {
  oldCents: number;
  newCents: number;
  line: string;
}

const MONEY = /\$\s?(\d{1,3}(?:,\d{3})+|\d+)(\.\d{2})?(?!\d)/g;
const cents = (line: string): number[] =>
  [...line.matchAll(MONEY)].map((m) => Number((m[1] ?? '').replaceAll(',', '')) * 100 + Number((m[2] ?? '.00').slice(1)));
const template = (line: string): string => line.replace(MONEY, '$#').replace(/\d+/g, '#');

/** Dollar amounts that changed inside an otherwise identical line. A line whose wording also changed needs a person. */
export function figureChanges({ removed, added }: TextChange): FigureChange[] {
  const changes: FigureChange[] = [];
  for (const shape of new Set(removed.map(template))) {
    const before = removed.filter((line) => template(line) === shape);
    const after = added.filter((line) => template(line) === shape);
    const [old, now] = [before[0], after[0]];
    // Two lines of the same shape cannot be paired safely.
    if (before.length !== 1 || after.length !== 1 || old === undefined || now === undefined) continue;
    const next = cents(now);
    cents(old).forEach((oldCents, i) => {
      const newCents = next[i];
      if (newCents !== undefined && newCents !== oldCents) changes.push({ oldCents, newCents, line: now });
    });
  }
  return changes;
}

const MONEY_KEYS = new Set(['cents', 'minCents', 'maxCents']);

/**
 * A draft of a record with the new amounts, or null when no recorded amount changed.
 * It is always a draft: a person approves it after an independent check.
 */
export function draftUpdate(program: Program, changes: readonly FigureChange[]): { draft: Program; replaced: FigureChange[] } | null {
  const usable = changes.filter((c) => changes.every((other) => other.oldCents !== c.oldCents || other.newCents === c.newCents));
  const replaced = new Set<FigureChange>();
  const walk = (value: unknown, key: string): unknown => {
    if (Array.isArray(value)) return value.map((item) => walk(item, key));
    if (typeof value === 'object' && value !== null) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, k)]));
    const change = typeof value === 'number' && MONEY_KEYS.has(key) ? usable.find((c) => c.oldCents === value) : undefined;
    if (!change) return value;
    replaced.add(change);
    return change.newCents;
  };
  const eligibility = walk(program.eligibility, '') as Program['eligibility'];
  const amount = walk(program.amount, '') as Program['amount'];
  if (replaced.size === 0) return null;
  return { draft: { ...program, eligibility, amount, reviewStatus: 'draft', verifiedOn: null }, replaced: [...replaced] };
}

export interface WatchedPage {
  url: string;
  /** Records that rely on this page for a fact. */
  usedBy: string[];
  /** Records that send people here to apply or get a form. A dead one is urgent. */
  linkFor: string[];
}

export function pagesToWatch(programs: readonly Program[], taxYears: readonly TaxYear[], dates: readonly KeyDate[] = [], planning: Planning | null = null): WatchedPage[] {
  const pages = new Map<string, WatchedPage>();
  const add = (raw: string, list: 'usedBy' | 'linkFor', id: string): void => {
    const url = raw.replace(/#.*$/, '');
    const page = pages.get(url) ?? { url, usedBy: [], linkFor: [] };
    if (!page[list].includes(id)) page[list].push(id);
    pages.set(url, page);
  };
  for (const p of programs) {
    for (const s of p.sources) add(s.url, 'usedBy', p.id);
    if (p.claim) for (const url of [p.claim.applyUrl, ...p.claim.forms.map((f) => f.pageUrl)]) add(url, 'linkFor', p.id);
  }
  for (const t of taxYears) for (const s of t.sources) add(s.url, 'usedBy', `tax/${String(t.year)}/${t.jurisdiction}`);
  for (const d of dates) for (const url of [d.url.en, d.url.fr]) add(url, 'usedBy', `dates/${d.id}`);
  for (const [group, { sources }] of Object.entries(planning ?? {})) for (const s of sources) for (const url of [s.url.en, s.url.fr]) add(url, 'usedBy', `planning/${group}`);
  return [...pages.values()].sort((a, b) => a.url.localeCompare(b.url, 'en'));
}

export type Fetched = { kind: 'page'; text: string; links: PageLink[] } | { kind: 'gone'; status: number } | { kind: 'not-checked'; reason: string };

export interface PageState {
  /** The last day the page was read successfully. */
  readOn: string | null;
  /** The day a change that nobody has reviewed yet was first seen. */
  changedOn: string | null;
}

export type Outcome = 'new' | 'unchanged' | 'changed' | 'gone' | 'not-checked';

/** A failed fetch is "not checked", never "unchanged", and does not move the date of the last good read. */
export function judge(baseline: string | null, fetched: Fetched, state: PageState | undefined, today: string): { outcome: Outcome; state: PageState } {
  const last = state ?? { readOn: null, changedOn: null };
  if (fetched.kind !== 'page') return { outcome: fetched.kind, state: last };
  if (baseline === null) return { outcome: 'new', state: { readOn: today, changedOn: null } };
  if (baseline === fetched.text) return { outcome: 'unchanged', state: { readOn: today, changedOn: null } };
  return { outcome: 'changed', state: { readOn: today, changedOn: last.changedOn ?? today } };
}

export const STALE_AFTER_DAYS = 90;

/** True when an amount must be hidden because its page has not been read for 90 days. */
export function isStale(readOn: string | null, today: string): boolean {
  return readOn === null || (Date.parse(today) - Date.parse(readOn)) / 86_400_000 > STALE_AFTER_DAYS;
}

export interface Robots {
  allows: (path: string) => boolean;
  delaySeconds: number;
}
/** What a site's robots.txt asks of every automated reader ("User-agent: *"). The longest matching rule wins, and "allow" wins a tie. */
export function parseRobots(text: string): Robots {
  const rules: { allow: boolean; length: number; pattern: RegExp }[] = [];
  let delaySeconds = 0;
  let applies = false;
  let inAgents = false;
  for (const raw of text.split(/\r?\n/)) {
    const [, key, value] = /^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i.exec(raw.replace(/#.*/, '')) ?? [];
    if (key === undefined || value === undefined) continue;
    const name = key.toLowerCase();
    if (name === 'user-agent') {
      applies = (inAgents && applies) || value === '*';
      inAgents = true;
      continue;
    }
    inAgents = false;
    if (!applies) continue;
    if (name === 'crawl-delay') delaySeconds = Math.max(delaySeconds, Number(value) || 0);
    if ((name === 'allow' || name === 'disallow') && value !== '') {
      const end = value.endsWith('$');
      const body = (end ? value.slice(0, -1) : value).split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
      rules.push({ allow: name === 'allow', length: value.length, pattern: new RegExp(`^${body}${end ? '$' : ''}`) });
    }
  }
  return {
    delaySeconds,
    allows: (path) => {
      const hits = rules.filter((r) => r.pattern.test(path)).sort((a, b) => b.length - a.length || Number(b.allow) - Number(a.allow));
      return hits[0]?.allow ?? true;
    },
  };
}
