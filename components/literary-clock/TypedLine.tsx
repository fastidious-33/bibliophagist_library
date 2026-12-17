'use client';

import { useEffect, useState } from 'react';
import { Highlighted } from './highlight';
import type { ClockQuote } from './types';

/** One typed letter every 45 ms: calm, not a rattle. */
const TYPE_MS = 45;

/** No quote takes longer than this to type: a long one types faster
 *  (only quotes over 333 letters, about 1 in 9; the longest, 760, at
 *  about 20 ms a letter), so there are always 45 seconds left to read. */
const MAX_TYPING_MS = 15_000;

/**
 * A quote typing in, its time phrase marked, with a cursor line after it:
 * steady while typing, a slow soft fade once done. Shared by the strip and
 * the pocket watch; the caller wraps it. Mount it afresh for each quote
 * (key it on the quote's id). With "reduce motion" on, the quote appears
 * whole. Only ever rendered in the browser (quotes arrive by fetch), so
 * the reduced-motion check can run straight away.
 */
export function TypedText({
  quote,
  paused = false,
  markClass,
  caretClass,
  breaks = 'keep',
}: {
  quote: ClockQuote;
  paused?: boolean;
  markClass: string;
  caretClass: string;
  breaks?: 'keep' | 'slash';
}) {
  const [shown, setShown] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? quote.text.length : 0,
  );
  const step = Math.min(TYPE_MS, MAX_TYPING_MS / quote.text.length);
  useEffect(() => {
    if (paused || shown >= quote.text.length) return;
    const timer = window.setTimeout(() => setShown((n) => n + 1), step);
    return () => window.clearTimeout(timer);
  }, [paused, shown, step, quote.text.length]);
  const typing = shown < quote.text.length;

  return (
    <>
      <Highlighted text={quote.text.slice(0, shown)} phrase={quote.phrase} className={markClass} breaks={breaks} />
      <span className={`${caretClass}${typing ? ' is-typing' : ''}`} />
    </>
  );
}
