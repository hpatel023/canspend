import Link from 'next/link';
import { Icon } from '../../../components/icon.tsx';
import { PageTop } from '../../../components/page-top.tsx';
import { EVENTS } from '../../../lib/events.ts';
import { MESSAGES } from '../../../lib/i18n.ts';
import { localeOf, titled } from '../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.events.title);

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(props);
  const t = MESSAGES[locale];
  return (
    <main id="main">
      <PageTop locale={locale} page="events" title={t.events.title} intro={t.events.intro} />
      <ul className="picks">{EVENTS.map((x) => <li key={x.id}><Link href={`/${locale}/events/${x.id}`}><Icon name={x.icon} />{t.events.list[x.id][0]}</Link></li>)}</ul>
    </main>
  );
}
