'use client';
import type { KeyDate, Merchant, Program, TaxYear } from '@charles/data-schema';
import { type HouseholdAssessment, type Profile, type Situation, type Tables, assessHousehold, situationOn } from '@charles/eligibility';
import { Table } from '@charles/tax-engine';
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { BASE } from '../lib/product.ts';
import { SAMPLE_KEY } from '../lib/sample.ts';
import { DISPLAY_KEY } from '../lib/display.ts';
import { EMPTY, KEY, TOUR_KEY, type Saved, readSaved, toProfile } from '../lib/saved.ts';

interface Facts {
  programs: Program[];
  tables: Tables;
  dates: KeyDate[];
  merchants: Merchant[];
}
interface Store {
  locale: Locale;
  t: (typeof MESSAGES)[Locale];
  today: string;
  saved: Saved;
  /** A made-up household is open. The visitor's own plan is not read or changed. */
  sample: boolean;
  leaveSample: () => void;
  /** False until the browser's copy has been read. */
  loaded: boolean;
  facts: Facts | null;
  failed: boolean;
  /** The browser refused to keep the latest change. */
  notKept: boolean;
  /** `label` offers an undo and names what was done. */
  update: (change: (s: Saved) => Saved, label?: string) => void;
  undo: () => void;
  undoLabel: string | null;
  dismiss: () => void;
  erase: () => void;
}

const Context = createContext<Store | null>(null);

export const localDate = (): string => {
  const now = new Date();
  return `${String(now.getFullYear())}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export function StoreProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const [saved, setSaved] = useState<Saved>(EMPTY);
  const [sample, setSample] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState('2026-01-01');
  const [facts, setFacts] = useState<Facts | null>(null);
  const [failed, setFailed] = useState(false);
  const [notKept, setNotKept] = useState(false);
  const [before, setBefore] = useState<{ saved: Saved; label: string } | null>(null);

  // The browser's copy cannot be read while the page is built, so it is read once the page opens.
  const read = useCallback((): void => {
    let text: string | null = null;
    let made: Saved | null = null;
    try {
      made = readSaved(window.sessionStorage.getItem(SAMPLE_KEY) ?? '');
      text = window.localStorage.getItem(KEY);
    } catch {
      setNotKept(true);
    }
    setSample(made !== null);
    setSaved(made ?? (text === null ? EMPTY : (readSaved(text) ?? EMPTY)));
    setToday(localDate());
    setLoaded(true);
  }, []);
  useEffect(() => {
    read();
    // Keeps two open tabs the same.
    const changed = (e: StorageEvent): void => {
      if (e.key === KEY || e.key === null) read();
    };
    window.addEventListener('storage', changed);
    return () => { window.removeEventListener('storage', changed); };
  }, [read]);

  useEffect(() => {
    const get = async (file: string): Promise<unknown> => {
      const response = await fetch(`${BASE}/data/${file}`);
      if (!response.ok) throw new Error(file);
      return response.json() as Promise<unknown>;
    };
    Promise.all([get('programs.json'), get('tax.json'), get('dates.json'), get('merchants.json')])
      .then(([programs, tax, dates, merchants]) => {
        // The files were checked against their schemas before the build.
        const tables = Object.fromEntries(
          Object.entries(tax as Record<string, { federal: TaxYear; ontario: TaxYear; others?: Record<string, TaxYear> }>).map(([y, d]) => [y, { federal: new Table(d.federal), ontario: new Table(d.ontario), others: Object.fromEntries(Object.entries(d.others ?? {}).map(([j, file]) => [j, new Table(file)])) }]),
        );
        setFacts({ programs: programs as Program[], tables, dates: dates as KeyDate[], merchants: merchants as Merchant[] });
      })
      .catch(() => { setFailed(true); });
  }, []);

  const keep = useCallback((next: Saved): void => {
    setSaved(next);
    try {
      if (sample) window.sessionStorage.setItem(SAMPLE_KEY, JSON.stringify(next));
      else window.localStorage.setItem(KEY, JSON.stringify(next));
      setNotKept(false);
    } catch {
      setNotKept(true);
    }
  }, [sample]);

  const store = useMemo<Store>(() => ({
    locale, t: MESSAGES[locale], today, saved, sample, loaded, facts, failed, notKept,
    leaveSample: () => {
      try {
        window.sessionStorage.removeItem(SAMPLE_KEY);
      } catch { /* Storage is blocked, so no sample could be open. */ }
      setBefore(null);
      read();
    },
    update: (change, label) => {
      if (label !== undefined) setBefore({ saved, label });
      else setBefore(null);
      keep(change(saved));
    },
    undo: () => {
      if (before) keep(before.saved);
      setBefore(null);
    },
    undoLabel: before?.label ?? null,
    dismiss: () => { setBefore(null); },
    erase: () => {
      setSaved(EMPTY);
      setBefore(null);
      try {
        window.localStorage.removeItem(KEY);
        window.localStorage.removeItem(TOUR_KEY);
        window.localStorage.removeItem(DISPLAY_KEY);
        delete document.documentElement.dataset.theme;
        delete document.documentElement.dataset.size;
      } catch {
        setNotKept(true);
      }
    },
  }), [locale, today, saved, sample, loaded, facts, failed, notKept, before, keep, read]);

  return <Context value={store}>{children}</Context>;
}

export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error('StoreProvider is missing');
  return store;
}

export interface Results {
  profile: Profile;
  situation: Situation;
  all: HouseholdAssessment[];
}
/** The household's tax and program results, worked out in the browser. Null until the data and first answers exist. */
export function useResults(): Results | null {
  const { saved, facts, today, loaded } = useStore();
  return useMemo(() => {
    const profile = loaded ? toProfile(saved) : null;
    if (!facts || !profile) return null;
    const situation = situationOn(profile, today, facts.tables);
    return { profile, situation, all: assessHousehold(facts.programs, situation) };
  }, [saved, facts, today, loaded]);
}
