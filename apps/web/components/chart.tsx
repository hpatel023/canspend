'use client';
import { type PointerEvent, useState } from 'react';

export interface Line {
  name: string;
  values: readonly number[];
  /** `keep` and `goal` are drawn solid with a soft fill below; `plain` is a dashed line to compare against. */
  tone: 'keep' | 'goal' | 'plain';
}
interface Props {
  /** One sentence that says what the chart shows, for people who cannot see it. */
  label: string;
  xs: readonly number[];
  lines: readonly Line[];
  /** Full wording for the pointer box and the table. */
  xText: (x: number) => string;
  yText: (y: number) => string;
  /** Short wording for the axis. */
  yTick: (y: number) => string;
  /** One point to single out, such as the visitor's own pay. It must be one of `xs`. */
  mark?: { x: number; text: string } | undefined;
  /** The heading of the first column of the table. */
  xHead: string;
  tableLabel: string;
  small?: boolean;
}

const pct = (n: number): string => `${String(Math.round(n * 1000) / 10)}%`;
/** The next round number above the largest value, so the top gridline has a short label. */
function ceiling(most: number): number {
  if (most <= 0) return 1;
  const step = 10 ** Math.floor(Math.log10(most));
  return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((m) => m * step >= most) ?? 10) * step;
}

/**
 * A line chart. Lines are drawn in a stretched picture; every word and dot is ordinary text placed over it,
 * so labels stay the same size on a phone. Pointing at it shows the figures; the table below has all of them.
 */
export function Chart({ label, xs, lines, xText, yText, yTick, mark, xHead, tableLabel, small = false }: Props) {
  const [at, setAt] = useState<number | null>(null);
  const first = xs[0] ?? 0;
  const span = Math.max(1, (xs.at(-1) ?? 1) - first);
  const top = ceiling(Math.max(...lines.flatMap((l) => l.values)));
  const px = (x: number): number => (x - first) / span;
  const py = (y: number): number => y / top;
  const path = (values: readonly number[]): string => values.map((y, i) => `${i === 0 ? 'M' : 'L'}${String(Math.round(px(xs[i] ?? 0) * 10000) / 100)} ${String(Math.round((1 - py(y)) * 10000) / 100)}`).join('');
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = first + ((e.clientX - box.left) / Math.max(1, box.width)) * span;
    let best = 0;
    xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs((xs[best] ?? 0) - x)) best = i; });
    setAt(best);
  };
  const main = lines.find((l) => l.tone !== 'plain') ?? lines[0];
  const markAt = mark ? xs.indexOf(mark.x) : -1;
  const markX = markAt < 0 ? 0 : px(xs[markAt] ?? 0);
  const ticks = [0.25, 0.5, 0.75, 1];
  const ends = small ? [0, xs.length - 1] : [0, Math.round((xs.length - 1) / 4), Math.round((xs.length - 1) / 2), Math.round(((xs.length - 1) * 3) / 4), xs.length - 1];
  return (
    <figure className={small ? 'chart small' : 'chart'}>
      {lines.length > 1 ? <figcaption>{lines.map((l) => <span key={l.name} data-tone={l.tone}>{l.name}</span>)}</figcaption> : null}
      <div className="plot" onPointerMove={move} onPointerDown={move} onPointerLeave={() => { setAt(null); }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={label}>
          {ticks.map((f) => <path key={f} className="rung" d={`M0 ${String(100 - f * 100)}H100`} />)}
          {lines.filter((l) => l.tone !== 'plain').map((l) => <path key={`${l.name}a`} className="fill" data-tone={l.tone} d={`${path(l.values)}L100 100L0 100Z`} />)}
          {lines.map((l) => <path key={l.name} className="curve" data-tone={l.tone} d={path(l.values)} />)}
        </svg>
        {ticks.map((f) => <span key={f} className="ytick num" style={{ bottom: pct(f) }}>{yTick(top * f)}</span>)}
        {mark && markAt >= 0 && main ? (
          <>
            <span className="cross mark" style={{ left: pct(markX) }} />
            <span className="spot" data-tone={main.tone} style={{ left: pct(markX), bottom: pct(py(main.values[markAt] ?? 0)) }} />
            <span className={markX > 0.7 ? 'pin end' : markX < 0.3 ? 'pin start' : 'pin'} style={{ left: pct(markX), bottom: pct(py(main.values[markAt] ?? 0)) }}>{mark.text}</span>
          </>
        ) : null}
        {at === null ? null : (
          <>
            <span className="cross" style={{ left: pct(px(xs[at] ?? 0)) }} />
            {lines.map((l) => <span key={l.name} className="spot" data-tone={l.tone} style={{ left: pct(px(xs[at] ?? 0)), bottom: pct(py(l.values[at] ?? 0)) }} />)}
            <div className={px(xs[at] ?? 0) > 0.5 ? 'readout end' : 'readout'} style={{ left: pct(px(xs[at] ?? 0)) }} aria-hidden="true">
              <strong>{xText(xs[at] ?? 0)}</strong>
              {lines.map((l) => <span key={l.name} data-tone={l.tone}>{lines.length > 1 ? `${l.name}: ` : ''}<b className="num">{yText(l.values[at] ?? 0)}</b></span>)}
            </div>
          </>
        )}
      </div>
      <p className="xticks" aria-hidden="true">{ends.map((i) => <span key={i}>{xText(xs[i] ?? 0)}</span>)}</p>
      <details>
        <summary>{tableLabel}</summary>
        <table>
          <caption className="hidden">{tableLabel}</caption>
          <thead><tr><th scope="col">{xHead}</th>{lines.map((l) => <th key={l.name} scope="col">{l.name}</th>)}</tr></thead>
          <tbody>{xs.map((x, i) => <tr key={x}><th scope="row">{xText(x)}</th>{lines.map((l) => <td key={l.name} className="num">{yText(l.values[i] ?? 0)}</td>)}</tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
