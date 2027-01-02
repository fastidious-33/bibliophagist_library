'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Highlighted } from './highlight';
import { TypedText } from './TypedLine';
import type { ClockQuote } from './types';
import { useLiteraryClock } from './useLiteraryClock';

/**
 * The literary clock as a strip under the site header (PLAN.md, "The
 * literary clock"; the look chosen from prototypes on 2026-12-15): the
 * minute stamped in red, then the minute's quote typing in on two lines,
 * the paper feeding up a line when it runs past the second. No box: it
 * sits on the page. Clicking opens a card with the whole quote; while it's
 * open the strip holds that quote (nothing else pauses it).
 *
 * `hideOn`: paths where it doesn't show, each with everything under it
 * ('/' is the home page alone). Screen readers get one still quote, not
 * the typing. With "reduce motion" on, the quote appears whole.
 */
export default function ClockStrip({ hideOn = [] }: { hideOn?: string[] }) {
  const rawPathname = usePathname();
  // On Vercel, the server can see the home page as "/index"
  const pathname = rawPathname === '/index' ? '/' : rawPathname;
  const hidden = hideOn.some((p) => (p === '/' ? pathname === '/' : pathname === p || pathname.startsWith(`${p}/`)));
  // The strip mounts afresh each time it's shown, so it starts watching for
  // the screen then (left mounted while hidden, it had no element to watch,
  // and stayed blank after moving from the home page to another).
  return hidden ? null : <Strip pathname={pathname} />;
}

function Strip({ pathname }: { pathname: string }) {
  const ref = useRef<HTMLElement>(null);
  const live = useLiteraryClock(ref);
  const [open, setOpen] = useState(false);
  const [quote, setQuote] = useState<ClockQuote | null>(null);
  const [path, setPath] = useState(pathname);
  const cardId = useId();

  // The minute's quote, unless the card is open (set during render, the
  // React way to follow a value, so the change and the render are one).
  if (live !== quote && !open) setQuote(live);
  // A new page closes the card.
  if (path !== pathname) {
    setPath(pathname);
    if (open) setOpen(false);
  }

  // While the card is open: a click elsewhere or Esc closes it.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <section ref={ref} className="literary-clock" aria-label="Literary clock">
        {quote && (
          <>
            <button
              type="button"
              className="literary-clock-line"
              aria-expanded={open}
              aria-controls={open ? cardId : undefined}
              aria-label={`${quote.time}: show the whole quote`}
              onClick={() => setOpen((was) => !was)}
            >
              <span key={`${quote.id}-stamp`} className="literary-clock-stamp">
                {quote.time}
              </span>
              <TypedLine key={`${quote.id}-line`} quote={quote} paused={open} />
              {/* Title, then author: one on each of the strip's two lines (on
                phones, side by side on a third). */}
              <span className="literary-clock-cite">
                <span>— {quote.title}</span>
                <span>{quote.author}</span>
              </span>
            </button>
            {open && (
              // A tap or click on the card closes it too (but not the end of
              // selecting some of its text, to copy).
              <div
                id={cardId}
                className="literary-clock-card"
                onClick={() => {
                  if (!window.getSelection()?.toString()) setOpen(false);
                }}
              >
                <p className="literary-clock-card-quote">
                  <Highlighted text={quote.text} phrase={quote.phrase} className="literary-clock-mark" />
                </p>
                <p className="literary-clock-card-cite">
                  {quote.time} · <cite>{quote.title}</cite>, {quote.author}
                </p>
              </div>
            )}
            <p className="literary-clock-sr">
              {quote.text} — {quote.title}, {quote.author}
            </p>
          </>
        )}
      </section>
      {/* Under the strip's line: "Tap" on touch screens, "Click" with a
          mouse. Its line is kept while the quote loads, so nothing moves. */}
      <p className="literary-clock-hint" aria-hidden="true">
        {quote && (
          <>
            <span className="literary-clock-hint-tap">Tap</span>
            <span className="literary-clock-hint-click">Click</span> to see the full quote
          </>
        )}
      </p>
    </>
  );
}

/**
 * The quote typing in. What's typed so far wraps on two lines; the gap
 * after it takes any spare room, so the text sits at the top until both
 * lines are full, then feeds up a line at a time (the column's flex-end
 * pushes the overflow off the top). Mounted afresh for each quote.
 */
function TypedLine({ quote, paused }: { quote: ClockQuote; paused: boolean }) {
  return (
    <span className="literary-clock-text" aria-hidden="true">
      <span className="literary-clock-typed">
        <TypedText
          quote={quote}
          paused={paused}
          markClass="literary-clock-mark"
          caretClass="literary-clock-caret"
          breaks="slash"
        />
      </span>
      <span className="literary-clock-gap" />
    </span>
  );
}
