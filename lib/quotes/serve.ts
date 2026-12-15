import type { ClockQuote, HourQuotes } from '@/components/literary-clock/types';
import quotesFile from './quotes.json';
import decisionsFile from './decisions.json';
import addedFile from './added.json';

/**
 * The literary clock's quotes, as served to the browser (PLAN.md, "The
 * literary clock"). quotes.json is built by tools/build_quotes.mjs;
 * decisions.json holds the librarian's verify/hide decisions, keyed by
 * quote id; added.json, quotes the librarian added (they start verified).
 * The last two are written by the review page, /desk/quotes. Read at
 * build time only: app/api/quotes/[hour] turns them into 24 static files,
 * so a change here needs a deploy.
 */

type Status = 'verified' | 'new';
type Decision = 'verified' | 'hidden';

type StoredQuote = {
  id: string;
  time: string;
  phrase: string;
  text: string;
  title: string;
  author: string;
  source: string;
  status: Status;
  book?: string;
};

export const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));

const decisions = decisionsFile as Record<string, Decision>;

/** Shown: verified from the start or by the librarian, and not hidden. */
function shown(q: StoredQuote): boolean {
  const decision = decisions[q.id];
  return decision === 'verified' || (decision !== 'hidden' && q.status === 'verified');
}

function toClock(q: StoredQuote): ClockQuote {
  const out: ClockQuote = { id: q.id, time: q.time, phrase: q.phrase, text: q.text, title: q.title, author: q.author };
  if (q.book) out.book = q.book;
  if (q.source === 'added') out.mine = true;
  return out;
}

let byMinute: Map<string, ClockQuote[]> | null = null;

/** Every shown quote, grouped by minute ("HH:MM"), built once. */
function minutes(): Map<string, ClockQuote[]> {
  if (byMinute) return byMinute;
  byMinute = new Map();
  for (const q of [...(quotesFile as { quotes: StoredQuote[] }).quotes, ...(addedFile as StoredQuote[])]) {
    if (!shown(q)) continue;
    const list = byMinute.get(q.time) ?? [];
    list.push(toClock(q));
    byMinute.set(q.time, list);
  }
  return byMinute;
}

/** One hour's quotes, or null for anything but "00"–"23". */
export function hourQuotes(hour: string): HourQuotes | null {
  if (!HOURS.includes(hour)) return null;
  const all = minutes();
  const quotes = [...all.entries()].filter(([time]) => time.startsWith(`${hour}:`)).flatMap(([, list]) => list);
  // The latest minute with quotes before this hour, going back round midnight.
  let before: ClockQuote[] = [];
  const start = Number(hour) * 60;
  for (let back = 1; back <= 1440; back++) {
    const m = (start - back + 1440) % 1440;
    const time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const list = all.get(time);
    if (list) {
      before = list;
      break;
    }
  }
  return { hour, quotes, before };
}
