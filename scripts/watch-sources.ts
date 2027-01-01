import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Discovery, Excluded, KeyDates, OfficialHosts, Planning, Program, TaxYear, isOfficial } from '@charles/data-schema';
import {
  type Fetched,
  type FigureChange,
  type PageState,
  type Robots,
  compareText,
  draftUpdate,
  figureChanges,
  isStale,
  judge,
  linkLines,
  meaningfulText,
  pageKey,
  pageLinks,
  pagesToWatch,
  parseRobots,
  unknownLinks,
} from './lib/watch.ts';

/**
 * Reads every official page the data relies on and reports what changed.
 * It also reads official lists of programs (data/discovery.json) and reports links the catalogue does not cover.
 *   npm run watch                        read all pages, write watch/report.md and drafts
 *   npm run watch -- --reviewed <url>    accept the new text of a page after its records were rechecked, or the new links of a list
 * It obeys each site's robots.txt, and reads one page at a time from each site.
 * It never edits the data folder. Pages are untrusted: their text is compared, never run or followed.
 */
const root = join(import.meta.dirname, '..');
const out = join(root, 'watch');
const file = (kind: 'pages' | 'pending', url: string): string => join(out, kind, `${pageKey(url)}.txt`);
/** Keeps the links of a list page apart from the text of the same page. */
const listKey = (url: string): string => `links:${url}`;
const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const folder = (path: string): string[] =>
  readdirSync(path, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.json'))
    .map((e) => join(e.parentPath, e.name));

for (const kind of ['pages', 'pending', 'drafts']) mkdirSync(join(out, kind), { recursive: true });
const statePath = join(out, 'state.json');
const states = (existsSync(statePath) ? json(statePath) : {}) as Record<string, PageState>;
const saveStates = (): void => {
  const sorted = Object.fromEntries(Object.entries(states).sort(([a], [b]) => a.localeCompare(b, 'en')));
  writeFileSync(statePath, `${JSON.stringify(sorted, null, 2)}\n`);
};
// en-CA formats dates as YYYY-MM-DD.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date());

const hosts = OfficialHosts.parse(json(join(root, 'data', 'official-hosts.json')));
const MAX_BYTES = 8_000_000;

const headers = { 'user-agent': 'Mozilla/5.0 (compatible; page-change-check)' };
const robots = new Map<string, Promise<Robots | null>>();
/** A site's rules for automated readers. Null when they cannot be read, so the site is left alone. */
async function rulesOf(origin: string): Promise<Robots | null> {
  try {
    const response = await fetch(`${origin}/robots.txt`, { signal: AbortSignal.timeout(25_000), headers });
    if (response.ok) return parseRobots(await response.text());
    return response.status === 404 || response.status === 410 ? parseRobots('') : null;
  } catch {
    return null;
  }
}

async function read(url: string): Promise<Fetched> {
  if (!isOfficial(url, hosts)) return { kind: 'not-checked', reason: 'not on an official site' };
  const { origin, pathname, search } = new URL(url);
  const rules = robots.get(origin) ?? rulesOf(origin);
  robots.set(origin, rules);
  const site = await rules;
  if (!site) return { kind: 'not-checked', reason: "the site's rules for automated readers could not be read" };
  if (!site.allows(pathname + search)) return { kind: 'not-checked', reason: 'the site asks automated readers not to open this page, so check it by hand' };
  await new Promise((resolve) => setTimeout(resolve, Math.max(0.2, site.delaySeconds) * 1000));
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(25_000), headers });
    if (!isOfficial(response.url, hosts)) return { kind: 'not-checked', reason: 'redirects to a site that is not official' };
    if (response.status === 404 || response.status === 410) return { kind: 'gone', status: response.status };
    if (!response.ok) return { kind: 'not-checked', reason: `the site answered ${String(response.status)}` };
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_BYTES) return { kind: 'not-checked', reason: 'the file is too large' };
    // The text of a PDF is not read, so any change to the file counts as a change.
    if (bytes.subarray(0, 5).toString('latin1') === '%PDF-') return { kind: 'page', text: `PDF file ${createHash('sha256').update(bytes).digest('hex')}`, links: [] };
    // Only text and link addresses are kept. The page itself is never saved.
    const html = bytes.toString('utf8');
    const text = meaningfulText(html);
    return text.length < 80 ? { kind: 'not-checked', reason: 'the page came back empty' } : { kind: 'page', text, links: pageLinks(html, response.url) };
  } catch (error) {
    return { kind: 'not-checked', reason: error instanceof Error && error.name === 'TimeoutError' ? 'timed out' : 'could not connect' };
  }
}

const reviewed = process.argv.indexOf('--reviewed');
if (reviewed !== -1) {
  const url = process.argv[reviewed + 1] ?? '';
  const waiting = [url, listKey(url)].filter((key) => existsSync(file('pending', key)));
  if (waiting.length === 0) throw new Error(`No unreviewed change for "${url}"`);
  for (const key of waiting) {
    renameSync(file('pending', key), file('pages', key));
    states[key] = { readOn: states[key]?.readOn ?? today, changedOn: null };
  }
  saveStates();
  console.log(`Accepted the new text of ${url}`);
} else {
  const programs = folder(join(root, 'data', 'programs')).map((f) => Program.parse(json(f)));
  const taxYears = folder(join(root, 'data', 'tax')).map((f) => TaxYear.parse(json(f)));
  const pages = pagesToWatch(programs, taxYears, KeyDates.parse(json(join(root, 'data', 'dates.json'))), Planning.parse(json(join(root, 'data', 'planning.json'))));

  const excluded = Excluded.parse(json(join(root, 'data', 'excluded.json')));
  const lists = Discovery.parse(json(join(root, 'data', 'discovery.json')));

  const counts = { new: 0, unchanged: 0, changed: 0, gone: 0, 'not-checked': 0 };
  const changed: string[] = [];
  const gone: string[] = [];
  const failed: string[] = [];
  const found: string[] = [];
  /** Reports links on a list page that the catalogue does not cover and nobody has reviewed. */
  const search = async ({ url, covers }: (typeof lists)[number]): Promise<void> => {
    const key = listKey(url);
    const fetched = await read(url);
    if (fetched.kind === 'gone') return void gone.push(`- ${url} (list of programs: ${covers})`);
    if (fetched.kind === 'not-checked') return void failed.push(`- ${url}: ${fetched.reason}. Last read: ${states[key]?.readOn ?? 'never'} (list of programs: ${covers})`);
    const reviewed = new Set(existsSync(file('pages', key)) ? readFileSync(file('pages', key), 'utf8').split('\n') : []);
    const fresh = unknownLinks(fetched.links, programs, excluded).filter((l) => !reviewed.has(linkLines([l])));
    states[key] = { readOn: today, changedOn: fresh.length > 0 ? (states[key]?.changedOn ?? today) : null };
    if (fresh.length === 0) {
      rmSync(file('pending', key), { force: true });
      return;
    }
    writeFileSync(file('pending', key), linkLines(fetched.links));
    found.push([`### ${covers}: ${url}`, '', ...linkLines(fresh).split('\n').map((line) => `    ${line}`)].join('\n'));
  };
  const figures = new Map<string, FigureChange[]>();
  const worker = async (queue: (typeof pages)[number][], host: string): Promise<void> => {
    for (const page of queue) {
      const { url } = page;
      const fetched = await read(url);
      const baseline = existsSync(file('pages', url)) ? readFileSync(file('pages', url), 'utf8') : null;
      const { outcome, state } = judge(baseline, fetched, states[url], today);
      states[url] = state;
      counts[outcome] += 1;
      const records = [...new Set([...page.usedBy, ...page.linkFor])].join(', ');
      if (fetched.kind === 'page' && outcome === 'new') writeFileSync(file('pages', url), fetched.text);
      if (outcome === 'unchanged') rmSync(file('pending', url), { force: true });
      if (fetched.kind === 'page' && outcome === 'changed') {
        writeFileSync(file('pending', url), fetched.text);
        const change = compareText(baseline ?? '', fetched.text);
        const money = figureChanges(change);
        for (const id of page.usedBy) figures.set(id, [...(figures.get(id) ?? []), ...money]);
        const show = (mark: string, lines: string[]): string[] => lines.slice(0, 40).map((l) => `    ${mark} ${l.slice(0, 300)}`);
        const more = Math.max(0, change.removed.length - 40) + Math.max(0, change.added.length - 40);
        changed.push(
          [`### ${url}`, '', `First seen ${state.changedOn ?? today}. Used by: ${records}`, '', ...show('-', change.removed), ...show('+', change.added), ...(more > 0 ? [`    (${String(more)} more lines)`] : [])].join('\n'),
        );
      }
      if (fetched.kind === 'gone') gone.push(`- ${page.linkFor.length > 0 ? '**URGENT, people are sent here to apply:** ' : ''}${url} (${records})`);
      if (fetched.kind === 'not-checked') failed.push(`- ${url}: ${fetched.reason}. Last read: ${state.readOn ?? 'never'} (${records})`);
    }
    for (const list of lists) if (new URL(list.url).host === host) await search(list);
  };
  // One queue for each site, so a site never gets two requests at once.
  const queues = Map.groupBy(pages, (p) => new URL(p.url).host);
  for (const { url } of lists) if (!queues.has(new URL(url).host)) queues.set(new URL(url).host, []);
  await Promise.all([...queues].map(([host, queue]) => worker(queue, host)));
  saveStates();

  for (const old of readdirSync(join(out, 'drafts'))) rmSync(join(out, 'drafts', old));
  const drafts: string[] = [];
  const dollars = (value: number): string => (value / 100).toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });
  for (const program of programs) {
    const update = draftUpdate(program, figures.get(program.id) ?? []);
    if (!update) continue;
    writeFileSync(join(out, 'drafts', `${program.id}.json`), `${JSON.stringify(update.draft, null, 2)}\n`);
    drafts.push(`- **${program.id}**: ${update.replaced.map((c) => `${dollars(c.oldCents)} → ${dollars(c.newCents)}`).join('; ')}`);
  }
  const stale = pages.filter((p) => p.usedBy.length > 0 && isStale(states[p.url]?.readOn ?? null, today)).map((p) => `- ${p.url} (${p.usedBy.join(', ')})`);

  const soon = new Date(Date.parse(today) + 45 * 86_400_000).toISOString().slice(0, 10);
  const renew = programs.flatMap((p) => (p.amountsUntil !== undefined && p.amountsUntil <= soon ? [`- ${p.amountsUntil}: ${p.id}`] : []));

  const section = (title: string, items: string[], join = '\n'): string => `## ${title} (${String(items.length)})\n\n${items.sort().join(join) || 'None.'}\n`;
  const report = [
    `# Official pages: ${today}\n`,
    `${String(pages.length)} pages: ${String(counts.unchanged)} unchanged, ${String(counts.changed)} changed, ${String(counts.new)} read for the first time, ${String(counts.gone)} gone, ${String(counts['not-checked'])} not checked.\n`,
    'Nothing here changes the site. Recheck each changed page, update its records, then run `npm run watch -- --reviewed <url>`.\n',
    section('Drafted updates to approve', drafts),
    section('Possible new programs', found, '\n\n'),
    section('Pages that are gone', gone),
    section('Changed pages', changed, '\n\n'),
    section('Not checked', failed),
    section('Amounts that end within 45 days, or already ended: look for the new ones', renew),
    section('Not read for 90 days: hide these amounts', stale),
  ].join('\n');
  writeFileSync(join(out, 'report.md'), report);
  console.log(report.split('\n').slice(0, 3).join('\n'), `\nDrafted updates: ${String(drafts.length)}. Lists with possible new programs: ${String(found.length)}. Full report: watch/report.md`);
  if (gone.length > 0) process.exitCode = 1;
}
