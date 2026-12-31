'use client';
import { useRouter } from 'next/navigation';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { SAMPLES, SAMPLE_KEY, type SampleId, sampleHousehold } from '../lib/sample.ts';
import { Faces, type Look, hueAt } from './art.tsx';
import { localDate } from './store.tsx';

const FACES: Record<SampleId, readonly Look[]> = { student: ['maya'], family: ['sam', 'alex', 'kid', 'kid2'], retired: ['rosa', 'jean'] };

/** Opens a full plan for made-up people, so that a visitor can look around before typing anything. */
export function Samples({ locale }: { locale: Locale }) {
  const router = useRouter();
  const s = MESSAGES[locale].samples;
  const open = (id: SampleId): void => {
    try {
      window.sessionStorage.setItem(SAMPLE_KEY, JSON.stringify(sampleHousehold(id, locale, localDate())));
    } catch { /* Storage is blocked, so the plan page will offer the first questions instead. */ }
    router.push(`/${locale}/overview`);
  };
  return (
    <ul className="samples">
      {SAMPLES.map((id, i) => {
        const [name, text] = s.people[id];
        return (
          <li key={id} data-hue={hueAt(i + 1)}>
            <Faces looks={FACES[id]} />
            <h3>{name}</h3>
            <p>{text}</p>
            <button type="button" className="second" aria-label={`${s.open}: ${name}`} onClick={() => { open(id); }}>{s.open}</button>
          </li>
        );
      })}
    </ul>
  );
}
