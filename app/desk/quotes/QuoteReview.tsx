'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Highlighted } from '@/components/literary-clock';
import { decideQuote, verifyMany } from './actions';

type Status = 'new' | 'verified' | 'hidden';
type Filter = Status | 'all';

export type ReviewQuote = {
  id: string;
  time: string;
  phrase: string;
  text: string;
  title: string;
  author: string;
  source: string;
  book?: string;
  /** How it started (undo goes back to this) and how it stands now. */
  start: 'new' | 'verified';
  status: Status;
};

const STATUS_LABEL: Record<Status, string> = { new: 'New', verified: 'Verified', hidden: 'Hidden' };
const FILTERS: Filter[] = ['new', 'verified', 'hidden', 'all'];

/**
 * One hour of quotes (or all of them), one at a time: V verify, H hide,
 * U undo, ← → move.
 * Decisions show at once and save in the background (an error puts the
 * quote back). The list is what matched the filter when it was set, so a
 * quote you verify while looking at "new" stays in place rather than
 * vanishing from under you.
 */
export default function QuoteReview({
  hour,
  hours,
  quotes,
  sources,
  authorNew,
}: {
  hour: string;
  hours: string[];
  quotes: ReviewQuote[];
  sources: { key: string; name: string }[];
  authorNew: Record<string, number>;
}) {
  const router = useRouter();
  const [statuses, setStatuses] = useState<Record<string, Status>>(() =>
    Object.fromEntries(quotes.map((q) => [q.id, q.status])),
  );
  const [filter, setFilter] = useState<Filter>('new');
  // The statuses as they were when the filter was last set.
  const [snapshot, setSnapshot] = useState(statuses);
  const [index, setIndex] = useState(0);
  const [authorLeft, setAuthorLeft] = useState(authorNew);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const list = quotes.filter((q) => filter === 'all' || snapshot[q.id] === filter);
  const at = Math.min(index, Math.max(0, list.length - 1));
  const current = list[at];
  const sourceName = (key: string) => sources.find((s) => s.key === key)?.name ?? key;

  function refilter(next: Filter) {
    setFilter(next);
    setSnapshot(statuses);
    setIndex(0);
  }

  async function decide(q: ReviewQuote, decision: 'verified' | 'hidden' | null) {
    const before = statuses[q.id];
    const after: Status = decision ?? q.start;
    setError('');
    setStatuses((s) => ({ ...s, [q.id]: after }));
    if (decision) setIndex(Math.min(at + 1, list.length - 1));
    const result = await decideQuote(q.id, decision);
    if (result.error) {
      setStatuses((s) => ({ ...s, [q.id]: before }));
      setError(result.error);
    }
  }

  async function bulk(match: { hour: string } | { author: string }, question: string) {
    if (!window.confirm(question)) return;
    setBusy(true);
    setError('');
    const result = await verifyMany(match);
    setBusy(false);
    if (result.error) return setError(result.error);
    const ids = new Set(result.ids ?? []);
    setStatuses((s) => Object.fromEntries(Object.entries(s).map(([id, st]) => [id, ids.has(id) ? 'verified' : st])));
    if ('author' in match) setAuthorLeft((a) => ({ ...a, [match.author]: 0 }));
  }

  // Keys: V, H, U, ← →. Not while typing in the add form, or with a modifier.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'ArrowRight') setIndex(Math.min(at + 1, list.length - 1));
      else if (e.key === 'ArrowLeft') setIndex(Math.max(at - 1, 0));
      else if (!current) return;
      else if (e.key === 'v' || e.key === 'V') void decide(current, 'verified');
      else if (e.key === 'h' || e.key === 'H') void decide(current, 'hidden');
      else if (e.key === 'u' || e.key === 'U') void decide(current, null);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const allHours = hour === 'all';
  const hourAt = hours.indexOf(hour);
  const span = allHours ? 'all hours' : `${hour}:00–${hour}:59`;
  const goHour = (h: string) => router.push(`/desk/quotes?hour=${h}`);
  // Still new in view (this hour, or all hours), whatever the status filter.
  const viewNew = quotes.filter((q) => statuses[q.id] === 'new').length;
  const status = current ? statuses[current.id] : undefined;
  const phraseFound = current ? current.text.toLowerCase().includes(current.phrase.toLowerCase()) : true;

  return (
    <section className="quote-review" aria-label="Review the quotes">
      <div className="quote-review-bar">
        <div className="quote-review-hours">
          {!allHours && (
            <button type="button" className="btn btn-secondary" onClick={() => goHour(hours[(hourAt + 23) % 24])}>
              ← {hours[(hourAt + 23) % 24]}:00
            </button>
          )}
          <label>
            <span className="visually-hidden">Hour</span>
            <select value={hour} onChange={(e) => goHour(e.target.value)}>
              <option value="all">All hours</option>
              {hours.map((h) => (
                <option key={h} value={h}>
                  {h}:00–{h}:59
                </option>
              ))}
            </select>
          </label>
          {!allHours && (
            <button type="button" className="btn btn-secondary" onClick={() => goHour(hours[(hourAt + 1) % 24])}>
              {hours[(hourAt + 1) % 24]}:00 →
            </button>
          )}
        </div>
        <div className="quote-review-filters" role="group" aria-label="Show">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              className="quote-review-filter"
              aria-pressed={filter === f}
              onClick={() => refilter(f)}
            >
              {f === 'all' ? 'All' : STATUS_LABEL[f]}{' '}
              <span>({f === 'all' ? quotes.length : quotes.filter((q) => statuses[q.id] === f).length})</span>
            </button>
          ))}
        </div>
      </div>

      <p className="quote-review-count" aria-live="polite">
        {list.length ? `${at + 1} of ${list.length}` : 'None'} ·{' '}
        {filter === 'all' ? 'all' : STATUS_LABEL[filter].toLowerCase()}· {span}
      </p>

      {viewNew > 0 && (
        <p className="quote-review-bulk">
          <button
            type="button"
            className="text-button"
            disabled={busy}
            onClick={() =>
              bulk(
                { hour },
                `Verify all ${viewNew.toLocaleString('en-IN')} new quotes in ${span}, without reading them?`,
              )
            }
          >
            {busy ? 'Verifying…' : `Verify all ${viewNew.toLocaleString('en-IN')} new in ${span}`}
          </button>
        </p>
      )}

      {current && status ? (
        <article className="quote-review-card">
          <p className="quote-review-meta">
            <span className="quote-review-time">{current.time}</span>
            <span className={`quote-review-status is-${status}`}>{STATUS_LABEL[status]}</span>
            <span>{sourceName(current.source)}</span>
            {current.book && (
              <Link href={`/catalog/${current.book}`} target="_blank">
                On the shelves
              </Link>
            )}
          </p>
          <blockquote className="quote-review-text">
            <Highlighted text={current.text} phrase={current.phrase} className="quote-review-mark" />
          </blockquote>
          <p className="quote-review-cite">
            &mdash; <cite>{current.title}</cite>, {current.author}
          </p>
          {!phraseFound && (
            <p className="member-error">
              The time phrase &ldquo;{current.phrase}&rdquo; isn&rsquo;t in the quote, so nothing will be highlighted.
            </p>
          )}

          <div className="btn-row quote-review-actions">
            <button type="button" className="btn btn-primary" onClick={() => decide(current, 'verified')}>
              Verify <kbd>V</kbd>
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => decide(current, 'hidden')}>
              Hide <kbd>H</kbd>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => decide(current, null)}
              disabled={status === current.start}
            >
              Undo <kbd>U</kbd>
            </button>
            <span className="quote-review-move">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIndex(Math.max(at - 1, 0))}
                disabled={at === 0}
              >
                ← Back
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIndex(Math.min(at + 1, list.length - 1))}
                disabled={at >= list.length - 1}
              >
                Next →
              </button>
            </span>
          </div>

          <div className="quote-review-bulk">
            {(authorLeft[current.author] ?? 0) > 0 && (
              <button
                type="button"
                className="text-button"
                disabled={busy}
                onClick={() =>
                  bulk(
                    { author: current.author },
                    `Verify all ${authorLeft[current.author]} new quotes by ${current.author}, in every hour, without reading them?`,
                  )
                }
              >
                Verify all {authorLeft[current.author]} new by {current.author} (every hour)
              </button>
            )}
          </div>
        </article>
      ) : (
        <p className="desk-note">
          Nothing {filter === 'all' ? '' : `${STATUS_LABEL[filter].toLowerCase()} `}here in {span}. Try another filter
          or hour.
        </p>
      )}

      {error && (
        <p className="member-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
