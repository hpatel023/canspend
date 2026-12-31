'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import type { Rule } from '@charles/data-schema';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import type { Asked } from '../lib/short-check.ts';

/** The rules engine loads only when someone starts, so the page itself stays light. */
const Run = dynamic(() => import('./short-check-run.tsx').then((m) => m.ShortCheckRun), { ssr: false });

/** A few questions about one program. The answers live in this part of the page and nowhere else. */
export function ShortCheck({ locale, rule, questions }: { locale: Locale; rule: Rule; questions: Asked[] }) {
  const t = MESSAGES[locale].shortCheck;
  const [on, setOn] = useState(false);
  return (
    <section className="card short-check" aria-labelledby="shortCheck">
      <h2 id="shortCheck">{t.title}</h2>
      {on ? <Run locale={locale} rule={rule} questions={questions} /> : (
        <>
          <p>{t.intro(questions.length)}</p>
          <p><button type="button" onClick={() => { setOn(true); }}>{t.start}</button></p>
        </>
      )}
    </section>
  );
}
