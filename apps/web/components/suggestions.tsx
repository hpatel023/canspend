'use client';
import type { HouseholdAssessment } from '@charles/eligibility';
import type { HouseholdResult } from '@charles/tax-engine';
import Link from 'next/link';
import { adultNames, kidName } from '../lib/people.ts';
import { groupOf, suggested } from '../lib/results.ts';
import { amountText } from './benefits.tsx';
import { useStore } from './store.tsx';

const SHOWN = 3;

/** The claims most worth making now, worked out from this household's answers. */
export function Suggestions({ all, choices }: { all: readonly HouseholdAssessment[]; choices: HouseholdResult['choices'] | undefined }) {
  const { t, locale, saved } = useStore();
  const s = t.suggestions;
  const names = adultNames(saved, t);
  const claims = suggested(all, choices, names.length);
  const list = claims.slice(0, SHOWN);
  // With nothing to suggest, the next question is what helps, and it has its own card.
  if (list.length === 0) return null;
  const toCheck = all.filter((a) => groupOf(a) === 'info').length;
  return (
    <section className="suggest" aria-labelledby="suggest">
      <h2 id="suggest">{s.title}</h2>
      <p className="hint">{s.note(claims.length, toCheck)}</p>
      <ol>
        {list.map((a) => {
          const p = a.program;
          const who = a.subject.child !== undefined ? kidName(saved, a.subject.child, t) : p.assessedOn === 'person' && names.length > 1 ? names[a.subject.adult] : undefined;
          return (
            <li key={a.key}>
              <h3>{p.name[locale]}</h3>
              {who === undefined ? null : <p className="hint">{t.benefits.forWhom} {who}</p>}
              <p className="worth">{a.value.kind === 'unknown' ? s.noAmount : amountText(a, locale, t)}</p>
              <p className="hint">{groupOf(a) === 'gateway' ? s.gateway : groupOf(a) === 'tax' ? s.tax : p.deadline ? `${t.benefits.deadline}: ${p.deadline[locale]}` : s.claim}</p>
              <Link href={`/${locale}/benefits#${a.key}`} aria-label={`${s.how}: ${p.name[locale]}`}>{s.how}</Link>
            </li>
          );
        })}
      </ol>
      <p><Link className="button second" href={`/${locale}/benefits`}>{claims.length > SHOWN ? s.all(claims.length) : s.open}</Link></p>
    </section>
  );
}
