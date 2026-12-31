'use client';
import type { TaxYear } from '@charles/data-schema';
import { type Province, Table } from '@charles/tax-engine';
import { useEffect, useId, useMemo, useState } from 'react';
import { centsText, money, typedCents } from '../lib/format.ts';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { BASE } from '../lib/product.ts';
import { ONTARIO, type Place, type Sample, payCurve, samplePay } from '../lib/try-pay.ts';
import { PayCurve } from './pay-curve.tsx';
import { Split } from './split.tsx';

const MOST = 25_000_000;

/** A pay calculator for the home page. The first result is in the page; the rest is worked out in the browser. */
export function TryPay({ locale, first, curve }: { locale: Locale; first: Sample; curve: readonly Sample[] }) {
  const t = MESSAGES[locale];
  const h = t.home;
  const id = useId();
  const [text, setText] = useState(centsText(first.gross));
  const [tables, setTables] = useState<{ year: number; federal: Table; ontario: Table; others: Partial<Record<Province, Table>> } | null>(null);
  const [where, setWhere] = useState<Province>('on');
  useEffect(() => {
    fetch(`${BASE}/data/tax.json`).then((r) => r.json() as Promise<Record<string, { federal: TaxYear; ontario: TaxYear; others?: Partial<Record<Province, TaxYear>> }>>).then((all) => {
      // Someone may open the page in a later year than it was built.
      const now = new Date().getFullYear();
      const year = all[String(now)] ? now : first.year;
      const tax = all[String(year)];
      if (tax) setTables({ year, federal: new Table(tax.federal), ontario: new Table(tax.ontario), others: Object.fromEntries(Object.entries(tax.others ?? {}).map(([id, table]) => [id, new Table(table)])) });
    }).catch(() => { /* The first result stays in place. */ });
  }, [first.year]);
  const typed = typedCents(text);
  const bad = typed === null || typed < 0 || typed > MOST;
  // Ontario, then every other place whose table for this year the site has.
  const places = useMemo(() => (['on', ...Object.keys(tables?.others ?? {})] as Province[]).sort((x, y) => t.provinces[x].localeCompare(t.provinces[y], locale)), [tables, t, locale]);
  const place = useMemo((): Place => { const table = tables?.others[where]; return table ? { id: where, table } : ONTARIO; }, [tables, where]);
  const shown = useMemo(() => (tables && !bad && typed > 0 ? samplePay(typed, tables.year, tables.federal, tables.ontario, place) : null), [tables, bad, typed, place]) ?? (typed === first.gross && place.id === 'on' ? first : null);
  const line = useMemo(() => (tables ? payCurve(tables.year, tables.federal, tables.ontario, place) : curve), [tables, curve, place]);
  return (
    <section className="try" aria-labelledby={`${id}t`}>
      <div>
      <h2 id={`${id}t`}>{h.tryTitle}</h2>
      {places.length > 1 ? (
        <div className="field">
          <label htmlFor={`${id}w`}>{h.tryPlace}</label>
          <select id={`${id}w`} value={place.id} onChange={(e) => { setWhere(e.target.value as Province); }}>
            {places.map((p) => <option key={p} value={p}>{t.provinces[p]}</option>)}
          </select>
        </div>
      ) : null}
      <label htmlFor={id}>{h.tryLabel}</label>
      <span className="money"><span aria-hidden="true">$</span><input id={id} inputMode="decimal" autoComplete="off" value={text} disabled={tables === null} aria-invalid={bad} aria-describedby={`${id}n`} onChange={(e) => { setText(e.target.value); }} /></span>
      <input type="range" aria-label={h.trySlide} min={0} max={200_000} step={1000} disabled={tables === null} value={bad ? 0 : Math.min(200_000, Math.round(typed / 100))} aria-valuetext={bad ? undefined : money(typed, locale, true)} onChange={(e) => { setText(e.target.value); }} />
      {bad ? <p className="error" role="alert">{h.tryBad}</p> : null}
      {shown ? (
        <>
          <p className="big" data-total="try"><span className="num">{money(Math.round(shown.keep / 12), locale, true)}</span> <small>{h.tryKeep}</small></p>
          <Split locale={locale} parts={[{ id: 'keep', label: t.pay.keep, cents: shown.keep }, { id: 'federal', label: t.pay.federal, cents: shown.federal }, { id: 'provincial', label: place.id === 'on' ? t.pay.provincial : t.pay.noProvincial, cents: shown.provincial }, { id: 'cpp', label: t.pay.cpp, cents: shown.cpp }]} />
        </>
      ) : null}
      <p className="hint" id={`${id}n`}>{h.tryNote(shown?.year ?? first.year, t.provinces[place.id])}{place.id === 'on' ? '' : ` ${t.overview.basicProvince}`}</p>
      </div>
      {shown ? (
        <div>
          <h3 className="chart-title">{t.chart.curve}</h3>
          <PayCurve locale={locale} curve={line} own={shown} ownText={t.chart.here} />
        </div>
      ) : null}
    </section>
  );
}
