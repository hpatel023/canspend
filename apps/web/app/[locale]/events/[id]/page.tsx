import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '../../../../components/icon.tsx';
import { publicAmount } from '../../../../lib/describe.ts';
import { EVENTS } from '../../../../lib/events.ts';
import { MESSAGES } from '../../../../lib/i18n.ts';
import { shownPrograms } from '../../../../lib/programs.ts';
import { localeOf } from '../../../../lib/titled.ts';

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

export const dynamicParams = false;
export const generateStaticParams = (): { id: string }[] => EVENTS.map(({ id }) => ({ id }));

const eventOf = async ({ params }: Props): Promise<(typeof EVENTS)[number] | undefined> => {
  const { id } = await params;
  return EVENTS.find((x) => x.id === id);
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const locale = await localeOf(props);
  const event = await eventOf(props);
  return event ? { title: MESSAGES[locale].events.list[event.id][0] } : {};
}

export default async function Page(props: Props) {
  const locale = await localeOf(props);
  const event = await eventOf(props);
  if (!event) notFound();
  const t = MESSAGES[locale];
  const e = t.events;
  const [name, steps] = e.list[event.id];
  const all = new Map((await shownPrograms()).map((p) => [p.id, p]));
  const programs = event.programs.flatMap((id) => all.get(id) ?? []);
  return (
    <main id="main">
      <p><Link href={`/${locale}/events`}>{e.all}</Link></p>
      <div className="pagehead"><Icon name={event.icon} /><div><h1>{name}</h1></div></div>
      <div className="event">
        <section className="card first">
          <h2>{e.first}</h2>
          <ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
          <p><Link className="button" href={`/${locale}/start`}>{e.check}</Link></p>
          <p className="hint">{e.checkNote}</p>
        </section>
        <section className="card">
          <h2>{e.programs}</h2>
          {(['ca', 'on', 'qc'] as const).map((place) => {
            const here = programs.filter((p) => p.jurisdiction === place);
            return here.length === 0 ? null : (
              <details key={place} open={place === 'ca'}>
                <summary>{place === 'ca' ? e.canada : t.provinces[place]} ({String(here.length)})</summary>
                <ul className="rows">
                  {here.map((p) => {
                    const amount = publicAmount(p, locale, t);
                    return (
                      <li key={p.id}>
                        <Link href={`/${locale}/programs/${p.id}`}>{p.name[locale]}</Link>
                        {amount === t.programs.depends ? null : <><br /><span className="hint">{amount}</span></>}
                      </li>
                    );
                  })}
                </ul>
              </details>
            );
          })}
        </section>
      </div>
      <p className="hint">{t.ages.note}</p>
    </main>
  );
}
