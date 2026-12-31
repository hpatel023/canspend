import { PageTop } from '../../../components/page-top.tsx';
import { SearchBox } from '../../../components/search.tsx';
import { EVENTS } from '../../../lib/events.ts';
import { MESSAGES } from '../../../lib/i18n.ts';
import { shownPrograms } from '../../../lib/programs.ts';
import { FAMILIAR } from '../../../lib/results.ts';
import type { Found } from '../../../lib/search.ts';
import { localeOf, titled } from '../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.search.title);

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  const at = (path: string): string => `/${locale}/${path}`;
  // Well-known programs come first among equal matches.
  const place = (id: string): number => (FAMILIAR.includes(id) ? FAMILIAR.indexOf(id) : FAMILIAR.length);
  const programs = (await shownPrograms()).sort((a, b) => place(a.id) - place(b.id) || a.name[locale].localeCompare(b.name[locale], locale));
  const entries: Found[] = [
    ...EVENTS.map((e): Found => ({ kind: 'event', title: t.events.list[e.id][0], text: t.events.list[e.id][1][0] ?? '', href: at(`events/${e.id}`), more: t.search.eventWords[e.id] })),
    ...programs.map((p): Found => ({
      kind: 'program', title: p.name[locale], text: `${t.types[p.type]} · ${p.agency[locale]}`, href: at(`programs/${p.id}`),
      more: [...p.formerNames.map((n) => n[locale]), p.claimant[locale], ...EVENTS.filter((e) => (e.programs as readonly string[]).includes(p.id)).map((e) => `${t.events.list[e.id][0]} ${t.search.eventWords[e.id]}`)].join(' '),
    })),
    ...t.glossary.terms.map(([term, text]): Found => ({ kind: 'word', title: term, text, href: at('glossary'), more: '' })),
    ...(['ages', 'ready', 'how', 'privacy'] as const).map((id): Found => ({ kind: 'page', title: t.footer[id], text: t.search.pages[id], href: at(id), more: '' })),
    ...(['pay', 'benefits', 'budget', 'bills', 'plans', 'taxes', 'papers', 'settings'] as const).map((id): Found => ({ kind: 'page', title: t[id].title, text: t.about[id], href: at(id), more: '' })),
  ];
  return (
    <main id="main">
      <PageTop locale={locale} page="search" title={t.search.title} intro={t.menu.notes.search} />
      <SearchBox locale={locale} entries={entries} />
    </main>
  );
}
