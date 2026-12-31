import { PageTop } from '../../../components/page-top.tsx';
import { ProgramList } from '../../../components/program-list.tsx';
import { publicAmount } from '../../../lib/describe.ts';
import { governmentOf } from '../../../lib/find.ts';
import { MESSAGES } from '../../../lib/i18n.ts';
import { shownPrograms, topicsOf } from '../../../lib/programs.ts';
import { localeOf, titled } from '../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.programs.title);

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  const programs = (await shownPrograms()).map((p) => ({
    id: p.id, name: p.name[locale], type: t.types[p.type], from: governmentOf(p.jurisdiction), topics: topicsOf(p),
    also: [...p.formerNames.map((n) => n[locale]), p.agency[locale], p.claimant[locale], publicAmount(p, locale, t)].join(' '),
  }));
  programs.sort((a, b) => a.name.localeCompare(b.name, locale));
  return (
    <main id="main">
      <PageTop locale={locale} page="programs" title={t.programs.title} intro={t.programs.intro} />
      <ProgramList locale={locale} programs={programs} />
    </main>
  );
}
