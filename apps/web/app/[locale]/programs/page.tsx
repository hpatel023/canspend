import { ProgramList } from '../../../components/program-list.tsx';
import { MESSAGES } from '../../../lib/i18n.ts';
import { shownPrograms } from '../../../lib/programs.ts';
import { localeOf, titled } from '../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.programs.title);

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  const programs = (await shownPrograms()).map((p) => ({ id: p.id, name: p.name[locale], former: p.formerNames.map((n) => n[locale]).join(' '), type: t.types[p.type] }));
  programs.sort((a, b) => a.name.localeCompare(b.name, locale));
  return (
    <main id="main">
      <h1>{t.programs.title}</h1>
      <p>{t.programs.intro}</p>
      <ProgramList locale={locale} programs={programs} />
    </main>
  );
}
