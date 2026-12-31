'use client';
import { money, shortMoney } from '../lib/format.ts';
import { type Locale, MESSAGES } from '../lib/i18n.ts';
import type { Sample } from '../lib/try-pay.ts';
import { Chart } from './chart.tsx';

/** Take-home pay at every level of pay, with one pay singled out. */
export function PayCurve({ locale, curve, own, ownText }: { locale: Locale; curve: readonly Sample[]; own?: Sample | null | undefined; ownText?: string | undefined }) {
  const t = MESSAGES[locale];
  const top = curve.at(-1)?.gross ?? 0;
  const marked = own && own.gross > 0 && own.gross <= top ? own : null;
  const points = marked && !curve.some((s) => s.gross === marked.gross) ? [...curve, marked].sort((a, b) => a.gross - b.gross) : curve;
  return (
    <Chart
      label={t.chart.curveLabel}
      xs={points.map((s) => s.gross)}
      lines={[{ name: t.chart.before, values: points.map((s) => s.gross), tone: 'plain' }, { name: t.pay.keep, values: points.map((s) => s.keep), tone: 'keep' }]}
      xText={(x) => money(x, locale, true)}
      yText={(y) => money(y, locale, true)}
      yTick={(y) => shortMoney(y, locale)}
      mark={marked ? { x: marked.gross, text: ownText ?? t.chart.yours } : undefined}
      xHead={t.chart.before}
      tableLabel={t.chart.table}
    />
  );
}
