'use client';
import type { Program } from '@charles/data-schema';
import { longDate } from '../lib/format.ts';
import { type Locale, MESSAGES } from '../lib/i18n.ts';

function Leave({ href, locale, children }: { href: string; locale: Locale; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children} <span className="hint">({MESSAGES[locale].common.newTab})</span></a>;
}

/** Everything needed to claim a program. With `done`, the steps can be ticked off. */
/**
 * A name for a source link that says which page it is, so that a list of links does not read "www.canada.ca" five times.
 * In English it is what the page was used for. That note is kept in English only, so in French it is the site and the last part of the page's address.
 */
function sourceName(url: string, supports: string, locale: Locale): string {
  const { hostname, pathname } = new URL(url);
  if (locale === 'en' && supports.trim() !== '') return supports;
  const last = decodeURIComponent(pathname.split('/').filter(Boolean).at(-1) ?? '').replace(/\.(html?|aspx|page)$/i, '').replaceAll(/[-_]+/g, ' ').trim();
  return last ? `${hostname}: ${last}` : hostname;
}

export function ClaimRecord({ program: p, locale, done, onTick, heading: H = 'h4' }: { program: Program; locale: Locale; done?: readonly number[]; onTick?: (step: number) => void; heading?: 'h3' | 'h4' }) {
  const t = MESSAGES[locale];
  const b = t.benefits;
  const c = p.claim;
  return (
    <div className="record">
      <dl>
        <dt>{b.claimant}</dt><dd>{p.claimant[locale]}</dd>
        {p.deadline ? <><dt>{b.deadline}</dt><dd>{p.deadline[locale]}</dd></> : null}
        {p.lookback ? <><dt>{b.lookback}</dt><dd>{p.lookback[locale]}</dd></> : null}
        {c?.automaticTrigger ? <><dt>{b.trigger}</dt><dd>{c.automaticTrigger[locale]}</dd></> : null}
      </dl>
      {c ? (
        <>
          <H>{b.steps}</H>
          {onTick ? (
            <ul className="ticks">
              {c.steps.map((s, i) => (
                <li key={s.en}><label className="choice"><input type="checkbox" checked={done?.includes(i) ?? false} onChange={() => { onTick(i); }} /><span>{s[locale]}</span></label></li>
              ))}
            </ul>
          ) : <ol>{c.steps.map((s) => <li key={s.en}>{s[locale]}</li>)}</ol>}
          <p><Leave href={c.applyUrl} locale={locale}><strong>{t.common.open}</strong></Leave></p>
          {c.forms.length > 0 ? <><H>{b.forms}</H><ul>{c.forms.map((f) => <li key={f.number + f.pageUrl}><Leave href={f.pageUrl} locale={locale}>{f.number}: {f.title[locale]}</Leave>{f.completedBy.map((x) => <span className="hint" key={x.part.en}><br />{x.part[locale]}</span>)}</li>)}</ul></> : null}
          {c.documents.length > 0 ? <><H>{b.documents}</H><ul>{c.documents.map((d) => <li key={d.item.en}>{d.item[locale]}<br /><span className="hint">{d.whereToGet[locale]}</span></li>)}</ul></> : null}
          <dl>
            <dt>{b.submitTo}</dt><dd>{c.submitTo[locale]}</dd>
            {c.phone ? <><dt>{b.phone}</dt><dd>{c.phone}</dd></> : null}
            {c.processingTime ? <><dt>{b.time}</dt><dd>{c.processingTime[locale]}</dd></> : null}
            <dt>{b.refused}</dt><dd>{c.ifRefused[locale]}</dd>
          </dl>
          {c.barriers.length > 0 ? <><H>{b.barriers}</H><ul>{c.barriers.map((x) => <li key={x.alternative.en}>{x.alternative[locale]}</li>)}</ul></> : null}
        </>
      ) : null}
      <H>{b.sources}</H>
      <ul className="small">
        {p.sources.map((s) => <li key={s.url}><Leave href={s.url} locale={locale}>{sourceName(s.url, s.supports, locale)}</Leave> <span className="hint">{locale === 'en' ? `${new URL(s.url).hostname}, ` : ''}{b.checked} {longDate(s.checkedOn, locale)}</span></li>)}
      </ul>
    </div>
  );
}
