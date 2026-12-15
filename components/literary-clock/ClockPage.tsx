'use client';

import Link from 'next/link';
import { useRef } from 'react';
import type { ClockQuote } from './types';
import { useLiteraryClockHour } from './useLiteraryClock';
import { Words } from './words';

/** "15:20" → "3:20 pm", "00:05" → "12:05 am". */
function withAmPm(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

const byTime = (a: ClockQuote, b: ClockQuote) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0);

/**
 * The literary clock on the home page (chosen from prototypes on
 * 2026-12-16): the minute's quote as a page of a book. A running head with
 * the title (linked to the book when it's on the shelves; `bookBase`, e.g.
 * "/catalog") and the author; the quote set like a novel's text, with a
 * drop capital and its time phrase in red; the time where the page number
 * goes. On the page, faint, above and below the quote: the end of the
 * quote just gone and the start of the one coming next. No page turn: when
 * the minute changes, the new words settle onto the page one after
 * another. Screen readers get the quote whole; with "reduce motion" on,
 * the words simply appear.
 *
 * Styles: the "Literary clock: the page" block in app/globals.css.
 */
export default function ClockPage({ bookBase }: { bookBase?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { quote, hour, next } = useLiteraryClockHour(ref, undefined, { withNext: true });

  let before: ClockQuote | undefined;
  let after: ClockQuote | undefined;
  if (quote && hour) {
    const list = [...hour.quotes].sort(byTime);
    // Across the hour's edges too: the last quote before this hour, the
    // first of the next.
    before = list.filter((q) => q.time < quote.time).at(-1) ?? hour.before.at(-1);
    after = list.find((q) => q.time > quote.time) ?? (next ? [...next.quotes].sort(byTime)[0] : undefined);
  }

  return (
    <div ref={ref} className="clock-page">
      {quote && (
        // Keyed on the quote, so each minute's words arrive afresh.
        <article key={quote.id} className="clock-page-sheet">
          <header className="clock-page-head">
            {quote.book && bookBase ? (
              <Link href={`${bookBase}/${quote.book}`}>{quote.title}</Link>
            ) : (
              <span>{quote.title}</span>
            )}
            <span>{quote.author}</span>
          </header>
          {before && <Neighbour quote={before} side="before" />}
          <p className="clock-page-text" aria-hidden="true">
            <Words text={quote.text} phrase={quote.phrase} markClass="clock-page-mark" />
          </p>
          <p className="clock-page-sr">
            {withAmPm(quote.time)}: {quote.text} — {quote.title}, {quote.author}
          </p>
          {after && <Neighbour quote={after} side="after" />}
          <footer className="clock-page-folio" aria-hidden="true">
            {withAmPm(quote.time)}
          </footer>
        </article>
      )}
    </div>
  );
}

/** Two faint lines of the quote before (its end) or after (its start). */
function Neighbour({ quote, side }: { quote: ClockQuote; side: 'before' | 'after' }) {
  return (
    <p className={`clock-page-edge clock-page-edge--${side}`} aria-hidden="true">
      <span className="clock-page-edge-text">
        <span className="clock-page-edge-time">{withAmPm(quote.time)}</span> {quote.text.replace(/\n/g, ' / ')}
      </span>
    </p>
  );
}
