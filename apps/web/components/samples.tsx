'use client';
import type { TaxYear } from '@charles/data-schema';
import type { Tables } from '@charles/eligibility';
import { Table } from '@charles/tax-engine';
import { useRouter } from 'next/navigation';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { BASE } from '../lib/product.ts';
import { SAMPLES, SAMPLE_KEY, type SampleId, sampleHousehold } from '../lib/sample.ts';
import { localDate } from './store.tsx';

/** Opens a full plan for made-up people, so that a visitor can look around before typing anything. */
export function Samples({ locale }: { locale: Locale }) {
  const router = useRouter();
  const s = MESSAGES[locale].samples;
  const open = async (id: SampleId): Promise<void> => {
    // The tax tables make the pay in the sample budget match its paycheques. Without them the sample still opens, with round figures.
    const tables = await fetch(`${BASE}/data/tax.json`).then((r) => r.json() as Promise<Record<string, { federal: TaxYear; ontario: TaxYear }>>)
      .then((tax): Tables => Object.fromEntries(Object.entries(tax).map(([y, d]) => [y, { federal: new Table(d.federal), ontario: new Table(d.ontario) }]))).catch(() => undefined);
    try {
      window.sessionStorage.setItem(SAMPLE_KEY, JSON.stringify(sampleHousehold(id, locale, localDate(), tables)));
    } catch { /* Storage is blocked, so the plan page will offer the first questions instead. */ }
    router.push(`/${locale}/overview`);
  };
  return (
    <ul className="samples">
      {SAMPLES.map((id) => {
        const [name, text] = s.people[id];
        return (
          <li key={id}>
            <h3>{name}</h3>
            <p>{text}</p>
            <button type="button" className="second" aria-label={`${s.open}: ${name}`} onClick={() => { void open(id); }}>{s.open}</button>
          </li>
        );
      })}
    </ul>
  );
}
