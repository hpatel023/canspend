'use client';
import { useStore } from '../../../components/store.tsx';

/** Shown when a page cannot be drawn, such as after a damaged copy was restored. Nothing is reported to us. */
export default function PageError({ reset }: { reset: () => void }) {
  const { t, erase } = useStore();
  return (
    <div role="alert">
      <h1>{t.common.broken}</h1>
      <p>{t.common.brokenNote}</p>
      <div className="actions">
        <button type="button" onClick={reset}>{t.common.tryAgain}</button>
        <button type="button" className="second" onClick={() => { erase(); reset(); }}>{t.settings.erase}</button>
      </div>
    </div>
  );
}
