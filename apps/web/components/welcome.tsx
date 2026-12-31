'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { KEY, readSaved } from '../lib/saved.ts';

/** Greets someone who already has a plan in this browser. Shows nothing to anyone else. */
export function Welcome({ locale }: { locale: Locale }) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    const look = (): void => {
      try {
        const saved = readSaved(window.localStorage.getItem(KEY) ?? '');
        if (saved?.ready) setName(saved.people[0]?.name.trim() ?? '');
      } catch { /* No plan can be read, so there is nobody to greet. */ }
    };
    look();
  }, []);
  if (name === null) return null;
  const h = MESSAGES[locale].home;
  return <p className="welcome"><span>{h.back(name)}</span> <Link href={`/${locale}/overview`}>{h.open}</Link></p>;
}
