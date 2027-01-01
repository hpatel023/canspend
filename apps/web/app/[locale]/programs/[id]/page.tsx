import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClaimRecord } from '../../../../components/claim.tsx';
import { PageTop } from '../../../../components/page-top.tsx';
import { ShortCheck } from '../../../../components/short-check.tsx';
import { type Line, amountNotes, brief, depth, outline, publicAmount } from '../../../../lib/describe.ts';
import { longDate } from '../../../../lib/format.ts';
import { MESSAGES, type Messages } from '../../../../lib/i18n.ts';
import { PRODUCT_NAME, REPOSITORY } from '../../../../lib/product.ts';
import { shownPrograms } from '../../../../lib/programs.ts';
import { shortCheck } from '../../../../lib/short-check.ts';
import { localeOf } from '../../../../lib/titled.ts';

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

export const dynamicParams = false;
export const generateStaticParams = async (): Promise<{ id: string }[]> => (await shownPrograms()).map(({ id }) => ({ id }));

export async function generateMetadata(props: Props): Promise<Metadata> {
  const locale = await localeOf(props);
  const { id } = await props.params;
  const program = (await shownPrograms()).find((p) => p.id === id);
  return program ? { title: program.name[locale] } : {};
}

function Rules({ line, t }: { line: Line; t: Messages['programs'] }) {
  if ('text' in line) return <>{line.text}</>;
  return (
    <>
      <strong>{t[line.group]}</strong>
      <ul>{line.lines.map((l, i) => <li key={i}><Rules line={l} t={t} /></li>)}</ul>
    </>
  );
}

export default async function Page(props: Props) {
  const locale = await localeOf(props);
  const { id } = await props.params;
  const programs = await shownPrograms();
  const program = programs.find((p) => p.id === id);
  if (!program) notFound();
  const t = MESSAGES[locale];
  const rules = outline(program.eligibility, locale, t);
  const report = `${REPOSITORY}/issues/new?${new URLSearchParams({ title: `${PRODUCT_NAME}: ${program.name[locale]} (${program.id})`, body: t.report.body }).toString()}`;
  const questions = shortCheck(program);
  const amount = publicAmount(program, locale, t);
  const notes = amountNotes(program, locale, t);
  const vague = amount === t.programs.depends && program.amount.kind === 'formula' && program.amount.duration !== undefined;
  const unlocks = programs.filter((p) => program.unlocks.includes(p.id));
  return (
    <main id="main">
      <PageTop locale={locale} page="programs" under title={program.name[locale]}>
        <p className="tags"><span className="tag">{t.types[program.type]}</span> <span>{program.agency[locale]}</span></p>
      </PageTop>
      <div className="program">
        <aside className="card" aria-label={t.programs.amount}>
          <h2>{t.programs.amount}</h2>
          {/* With no single figure to show, the words that say what the amount depends on take its place. */}
          {vague ? <p className="words">{notes[0]}</p> : <p>{amount}</p>}
          {notes.slice(vague ? 1 : 0).map((n) => <p key={n} className="hint">{n}</p>)}
          <p><Link className={questions ? 'button second' : 'button'} href={`/${locale}/start`}>{t.programs.check}</Link></p>
          {program.verifiedOn ? <p className="hint">{t.benefits.verified} {longDate(program.verifiedOn, locale)}</p> : null}
        </aside>
        <div>
          {questions ? <ShortCheck locale={locale} rule={program.eligibility} questions={questions} /> : null}
          <h2>{t.programs.rules}</h2>
          {depth(rules) > 1 ? (
            <>
              <p>{t.programs.inShort}</p>
              <ul className="in-short">{brief(rules, t, locale).map((text) => <li key={text}>{text}</li>)}</ul>
              <details className="all-rules"><summary>{t.programs.allRules}</summary><Rules line={rules} t={t.programs} /></details>
            </>
          ) : <Rules line={rules} t={t.programs} />}
          {unlocks.length > 0 ? <><h2>{t.benefits.unlocks}</h2><ul>{unlocks.map((p) => <li key={p.id}><Link href={`/${locale}/programs/${p.id}`}>{p.name[locale]}</Link></li>)}</ul></> : null}
          <h2>{t.benefits.claimIt}</h2>
          <ClaimRecord program={program} locale={locale} heading="h3" />
          <p className="note">{t.benefits.scam}</p>
          <details>
            <summary>{t.report.title}</summary>
            <p>{t.report.note}</p>
            <p><a href={report} target="_blank" rel="noopener noreferrer">{t.report.open} <span className="hint">({t.common.newTab})</span></a></p>
          </details>
        </div>
      </div>
    </main>
  );
}
