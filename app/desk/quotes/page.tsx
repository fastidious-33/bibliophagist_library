import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { readStore, statusOf } from '@/lib/quotes/review';
import DeskHeader from '../DeskHeader';
import AddQuote from './AddQuote';
import QuoteReview, { type ReviewQuote } from './QuoteReview';

export const metadata: Metadata = {
  title: 'Quotes · The desk',
  robots: { index: false, follow: false },
};

// Read fresh from disk on every visit.
export const dynamic = 'force-dynamic';

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));

/**
 * The literary clock's quote review (PLAN.md "The literary clock", group
 * 4): one hour of quotes at a time, verified or hidden one by one (V, H,
 * U, ← →) or in bulk, saved to lib/quotes/decisions.json, plus a form to
 * add a quote (lib/quotes/added.json). Development only: on the live site
 * it's not found, and the desk's layout already lets in only the
 * librarian. Commit the two files; the next deploy publishes them.
 */
export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ hour?: string }> }) {
  if (process.env.NODE_ENV !== 'development') notFound();
  const asked = (await searchParams).hour ?? '';
  // An hour ("00"–"23"), or "all"; the current hour if none is asked for.
  const hour = asked === 'all' || HOURS.includes(asked) ? asked : String(new Date().getHours()).padStart(2, '0');

  const { quotes, added, decisions, sources } = await readStore();
  const all = [...quotes, ...added];
  const inHour = all
    .filter((q) => hour === 'all' || q.time.startsWith(`${hour}:`))
    .sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));

  const list: ReviewQuote[] = inHour.map((q) => ({
    id: q.id,
    time: q.time,
    phrase: q.phrase,
    text: q.text,
    title: q.title,
    author: q.author,
    source: q.source,
    book: q.book,
    // How it started, and what's been decided since: undo goes back to the first.
    start: q.status === 'verified' ? 'verified' : 'new',
    status: statusOf(q, decisions),
  }));

  // For "verify all by this author": how many are still new, in every hour.
  const authorNew: Record<string, number> = {};
  const authors = new Set(inHour.map((q) => q.author));
  for (const q of quotes) {
    if (authors.has(q.author) && statusOf(q, decisions) === 'new') authorNew[q.author] = (authorNew[q.author] ?? 0) + 1;
  }

  const left = quotes.filter((q) => statusOf(q, decisions) === 'new').length;

  return (
    <>
      <DeskHeader title="Quotes" />
      <p className="desk-note">
        The literary clock&rsquo;s quotes, an hour at a time. Only verified quotes show on the clock.{' '}
        <strong>{left.toLocaleString('en-IN')}</strong> still to review in all. Decisions save straight to{' '}
        <code>lib/quotes/decisions.json</code>: commit it, and the next deploy publishes them.
      </p>
      <QuoteReview
        key={`${hour}-${list.length}`}
        hour={hour}
        hours={HOURS}
        quotes={list}
        sources={sources}
        authorNew={authorNew}
      />
      <AddQuote defaultTime={hour === 'all' ? '12:00' : `${hour}:00`} />
    </>
  );
}
