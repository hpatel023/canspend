import type { TaxYear } from '@charles/data-schema';
import Link from 'next/link';
import { PageTop } from '../../../components/page-top.tsx';
import { type Dated, changes } from '../../../lib/changes.ts';
import { longDate } from '../../../lib/format.ts';
import { MESSAGES } from '../../../lib/i18n.ts';
import { buildDay, listData, readData, shownPrograms } from '../../../lib/programs.ts';
import { HELD_TAX } from '../../../lib/tax-held.ts';
import { localeOf, titled } from '../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.changes.title);

/** How fresh the figures are: what is due for a check, what changes next, and the state of each tax table. Worked out from the data when the site is built. */
export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  const c = t.changes;
  const today = buildDay();
  const found = changes(await shownPrograms(), today);
  const files = (await listData('tax')).filter((f) => /^\d{4}\/[a-z]{2}\.json$/.test(f) && !HELD_TAX.includes(f.slice(5, 7))).sort();
  const tables = (await Promise.all(files.map((f) => readData(`tax/${f}`)))) as TaxYear[];
  const years = [...new Set(files.map((f) => f.slice(0, 4)))].sort().reverse().map((year) => {
    const list = tables.filter((_, i) => files[i]?.startsWith(year));
    const federal = list.find((x) => x.jurisdiction === 'ca');
    const places = list.filter((x) => x.jurisdiction !== 'ca');
    const [only] = places;
    return {
      year,
      covers: places.length === 1 && only && only.jurisdiction !== 'ca' ? c.andOne(t.provinces[only.jurisdiction]) : c.andPlaces(places.length),
      provisional: list.filter((x) => x.status === 'provisional').length,
      reason: federal?.provisionalReason?.[locale] ?? null,
      checked: list.flatMap((x) => x.sources.map((s) => s.checkedOn)).sort().at(-1) ?? today,
    };
  });
  const block = (title: string, note: string, list: readonly Dated[]) => (
    <section>
      <h2>{title}</h2>
      <p className="hint">{note}</p>
      {list.length === 0 ? <p>{c.none}</p> : (
        <ul className="dated">
          {list.map((x) => {
            const links = <ul>{x.programs.map((p) => <li key={p.id}><Link href={`/${locale}/programs/${p.id}`}>{p.name[locale]}</Link></li>)}</ul>;
            return (
              <li key={x.date}>
                <strong className="num">{longDate(x.date, locale)}</strong>
                <span>{c.count(x.programs.length)}</span>
                {x.programs.length <= 6 ? links : <details><summary>{c.show}</summary>{links}</details>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
  return (
    <main id="main" className="changes">
      <PageTop locale={locale} page="changes" title={c.title} intro={t.search.pages.changes} />
      {found.overdue.length > 0 ? block(c.overdue, c.overdueNote, found.overdue) : null}
      {block(c.next, c.nextNote, found.next)}
      {block(c.starting, c.startingNote, found.starting)}
      {block(c.ending, c.endingNote, found.ending)}
      <section>
        <h2>{c.tables}</h2>
        <p className="hint">{c.tablesNote}</p>
        <ul className="dated">
          {years.map((y) => (
            <li key={y.year}>
              <strong className="num">{y.year}</strong>
              <span>{y.provisional > 0 ? c.provisional : c.final}</span>
              <div>{y.covers}. {c.checkedOn(longDate(y.checked, locale))}{y.reason ? <p className="hint">{y.reason}</p> : null}</div>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>{c.checks}</h2>
        <p className="hint">{c.checksNote}</p>
        <ul className="dated">
          {found.checks.slice(0, 6).map((x) => <li key={x.date}><strong className="num">{longDate(x.date, locale)}</strong><span>{c.count(x.programs.length)}</span></li>)}
        </ul>
      </section>
    </main>
  );
}
