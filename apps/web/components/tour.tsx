'use client';
import { useEffect, useRef, useState } from 'react';
import { TOUR_KEY } from '../lib/saved.ts';
import { Art, type ArtName } from './art.tsx';
import { Icon, type IconName } from './icon.tsx';

const CARD_ART: Partial<Record<IconName, ArtName>> = { overview: 'home', benefits: 'benefits', budget: 'budget', pay: 'pay', taxes: 'tax', bills: 'bills', plans: 'goals', lock: 'trust', shield: 'trust', settings: 'home', check: 'ask' };
import { useStore } from './store.tsx';

/** Five short cards that show how the plan works. Offered once and never forced. The button to see them again stays. */
export function Tour({ offer }: { offer: boolean }) {
  const { t, saved, loaded } = useStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const look = (): void => {
      try {
        setSeen(window.localStorage.getItem(TOUR_KEY) !== null);
      } catch { /* Storage is blocked. The button is still there. */ }
    };
    look();
  }, []);
  const w = t.tour;
  const card = w.cards[at];
  if (!loaded || !saved.ready || !card) return null;
  const done = (): void => {
    setSeen(true);
    try {
      window.localStorage.setItem(TOUR_KEY, '1');
    } catch { /* It will be offered again next time. */ }
  };
  const open = (): void => {
    setAt(0);
    dialog.current?.showModal();
    heading.current?.focus();
  };
  const go = (to: number): void => {
    setAt(to);
    heading.current?.focus();
  };
  const [icon, title, text] = card;
  const last = at + 1 === w.cards.length;
  return (
    <>
      {!offer ? null : seen
        ? <p className="tour-link"><button type="button" className="quiet" onClick={open}><Icon name="help" />{w.open}</button></p>
        : (
          <section className="offer" aria-label={w.label}>
            <Icon name="help" />
            <p>{w.offer}</p>
            <div className="actions"><button type="button" onClick={open}>{w.start}</button><button type="button" className="quiet" onClick={done}>{w.no}</button></div>
          </section>
        )}
      <dialog ref={dialog} className="tour" aria-label={w.label} onClose={done}>
        <div className="picture"><Art name={CARD_ART[icon] ?? 'ask'} /></div>
        <p className="hint">{w.at(at + 1, w.cards.length)}</p>
        <h2 ref={heading} tabIndex={-1}>{title}</h2>
        <p>{text}</p>
        <div className="actions">
          {at > 0 ? <button type="button" className="second" onClick={() => { go(at - 1); }}>{t.common.back}</button> : null}
          <button type="button" onClick={() => { if (last) { done(); dialog.current?.close(); } else go(at + 1); }}>{last ? w.finish : t.common.next}</button>
          {last ? null : <button type="button" className="quiet" onClick={() => { dialog.current?.close(); }}>{w.no}</button>}
        </div>
      </dialog>
    </>
  );
}
