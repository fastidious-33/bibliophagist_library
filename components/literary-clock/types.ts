/**
 * The literary clock's data, as the browser gets it from /api/quotes/<hour>.
 * Shared by the server (lib/quotes/serve.ts) and the clock; the clock
 * itself imports nothing from the rest of the site, so it can move to its
 * own repo later.
 */

export type ClockQuote = {
  id: string;
  /** "HH:MM". */
  time: string;
  /** The words in the text that tell the time, to highlight. */
  phrase: string;
  text: string;
  title: string;
  author: string;
  /** The book's slug when it's on the shelves. */
  book?: string;
  /** Added by the librarian: shown first at its minute. */
  mine?: true;
};

/** One hour's file: its quotes, and the last quote shown before the hour
 *  (for empty minutes at its start: the nearest earlier quote). */
export type HourQuotes = { hour: string; quotes: ClockQuote[]; before: ClockQuote[] };
