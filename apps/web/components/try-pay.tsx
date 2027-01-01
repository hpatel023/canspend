'use client';
import type { TaxYear } from '@charles/data-schema';
import { type Province, Table } from '@charles/tax-engine';
import { useEffect, useId, useMemo, useState } from 'react';
import { centsText, money } from '../lib/format.ts';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import { BASE } from '../lib/product.ts';
import { ONTARIO, type Place, type Sample, TRY_MOST, payCurve, samplePay, tryInput } from '../lib/try-pay.ts';
import { PayCurve } from './pay-curve.tsx';
import { Split } from './split.tsx';

/** A pay calculator for the home page. The first result is in the page; the rest is worked out in the browser. */
export function TryPay({ locale, first, curve }: { locale: Locale; first: Sample; curve: readonly Sample[] }) {
  const t = MESSAGES[locale];
  const h = t.home;
  const id = useId();
  const [text, setText] = useState(centsText(first.gross));
  type Tables = { year: number; federal: Table; ontario: Table; others: Partial<Record<Province, Table>> };
  const [all, setAll] = useState<readonly Tables[] | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [where, setWhere] = useState<Province>('on');
  useEffect(() => {
    fetch(`${BASE}/data/tax.json`).then((r) => r.json() as Promise<Record<string, { federal: TaxYear; ontario: TaxYear; others?: Partial<Record<Province, TaxYear>> }>>).then((data) => {
      // Someone may open the page in a later year than it was built. The year about to start is offered too.
      const now = new Date().getFullYear();
      const years = Object.keys(data).map(Number).filter((y) => y <= Math.max(now, first.year) + 1).sort((x, y) => x - y).slice(-2);
      setAll(years.flatMap((year) => { const tax = data[String(year)]; return tax ? [{ year, federal: new Table(tax.federal), ontario: new Table(tax.ontario), others: Object.fromEntries(Object.entries(tax.others ?? {}).map(([id, table]) => [id, new Table(table)])) }] : []; }));
      if (years.includes(now)) setPicked((was) => was ?? now);
    }).catch(() => { /* The first result stays in place. */ });
  }, [first.year]);
  const tables = useMemo(() => all?.find((x) => x.year === (picked ?? first.year)) ?? all?.at(-1) ?? null, [all, picked, first.year]);
  const entry = tryInput(text);
  const bad = entry.kind === 'bad';
  const typed = entry.kind === 'amount' ? entry.cents : 0;
  // Ontario, then every other place whose table for this year the site has.
  const places = useMemo(() => (['on', ...Object.keys(tables?.others ?? {})] as Province[]).sort((x, y) => t.provinces[x].localeCompare(t.provinces[y], locale)), [tables, t, locale]);
  const place = useMemo((): Place => { const table = tables?.others[where]; return table ? { id: where, table } : ONTARIO; }, [tables, where]);
  const shown = useMemo(() => (tables && entry.kind === 'amount' ? samplePay(typed, tables.year, tables.federal, tables.ontario, place) : null), [tables, entry.kind, typed, place]) ?? (entry.kind === 'amount' && typed === first.gross && place.id === 'on' ? first : null);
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
      {all && all.length > 1 ? (
        <fieldset className="switcher">
          <legend>{h.tryYear}</legend>
          <div className="choices row">
            {all.map((x) => <label key={x.year} className="choice"><input type="radio" name={`${id}y`} checked={x.year === tables?.year} onChange={() => { setPicked(x.year); }} /><span>{x.year}</span></label>)}
          </div>
        </fieldset>
      ) : null}
      <label htmlFor={id}>{h.tryLabel}</label>
      <span className="money"><span aria-hidden="true">$</span><input id={id} inputMode="decimal" autoComplete="off" value={text} disabled={tables === null} aria-invalid={bad} aria-describedby={`${id}n`} onChange={(e) => { setText(e.target.value); }} /></span>
      <input type="range" aria-label={h.trySlide} min={0} max={TRY_MOST / 100} step={1000} disabled={tables === null} value={bad ? 0 : Math.round(typed / 100)} aria-valuetext={bad ? undefined : money(typed, locale, true)} onChange={(e) => { setText(e.target.value); }} />
      {bad ? <p className="error" role="alert">{h.tryBad}</p> : null}
      {entry.kind === 'empty' ? <p className="hint">{h.tryEmpty}</p> : null}
      <div aria-live="polite" aria-atomic="true">
      {shown ? (
        <>
          <p className="big" data-total="try"><span className="num">{money(Math.round(shown.keep / 12), locale, true)}</span> <small>{h.tryKeep}</small></p>
          <Split locale={locale} zero parts={[{ id: 'keep', label: t.pay.keep, cents: shown.keep }, { id: 'federal', label: t.pay.federal, cents: shown.federal }, { id: 'provincial', label: place.id === 'on' ? t.pay.provincial : t.pay.noProvincial, cents: shown.provincial }, { id: 'cpp', label: t.pay.cpp, cents: shown.cpp }]} />
        </>
      ) : null}
      </div>
      <p className="hint" id={`${id}n`}>{h.tryNote(shown?.year ?? first.year, t.provinces[place.id])}{place.id === 'on' ? '' : ` ${t.overview.basicProvince}`}</p>
      {tables && place.id === 'on' && !tables.ontario.has('lift-max') ? <p className="hint" data-note="lift">{h.tryNoLift(tables.year)}</p> : null}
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
