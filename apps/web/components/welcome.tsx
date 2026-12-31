'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { KEY, TOUR_KEY, readSaved } from '../lib/saved.ts';

/** Greets someone who already has a plan in this browser, and lets the next person on the same device start again. Shows nothing to anyone else. */
export function Welcome({ locale }: { locale: Locale }) {
  const [name, setName] = useState<string | null>(null);
  const [step, setStep] = useState<'greet' | 'sure' | 'gone'>('greet');
  useEffect(() => {
    const look = (): void => {
      try {
        const saved = readSaved(window.localStorage.getItem(KEY) ?? '');
        if (saved?.ready) setName(saved.people[0]?.name.trim() ?? '');
      } catch { /* No plan can be read, so there is nobody to greet. */ }
    };
    look();
  }, []);
  const t = MESSAGES[locale];
  const h = t.home;
  const forget = (): void => {
    try {
      window.localStorage.removeItem(KEY);
      window.localStorage.removeItem(TOUR_KEY);
      setStep('gone');
    } catch { /* The browser refused, so the answers are still there and the greeting stays. */ }
  };
  if (step === 'gone') return <p className="welcome" role="status">{t.settings.erased}</p>;
  if (name === null) return null;
  return (
    <p className="welcome">
      <span>{h.back(name)}</span> <Link href={`/${locale}/overview`}>{h.open}</Link>
      {step === 'sure'
        ? <> <span>{h.resetSure}</span> <button type="button" className="quiet" onClick={forget}>{h.resetYes}</button> <button type="button" className="quiet" onClick={() => { setStep('greet'); }}>{h.resetNo}</button></>
        : <> <button type="button" className="quiet" onClick={() => { setStep('sure'); }}>{h.reset}</button></>}
    </p>
  );
}
