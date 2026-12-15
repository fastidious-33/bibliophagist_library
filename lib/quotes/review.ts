import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * The literary clock's quote files, for the review page (/desk/quotes,
 * development only; PLAN.md "The literary clock", group 4). Read fresh
 * from disk on every call, not imported, so the page always shows what's
 * saved. Writes only decisions.json and added.json; quotes.json belongs to
 * tools/build_quotes.mjs.
 */

const DIR = join(process.cwd(), 'lib', 'quotes');
const QUOTES = join(DIR, 'quotes.json');
const DECISIONS = join(DIR, 'decisions.json');
const ADDED = join(DIR, 'added.json');

export type Decision = 'verified' | 'hidden';
export type ReviewStatus = 'new' | 'verified' | 'hidden';

/** A quote as stored: quotes.json's rows, and added.json's (source "added"). */
export type StoredQuote = {
  id: string;
  time: string;
  phrase: string;
  text: string;
  title: string;
  author: string;
  source: string;
  status: 'verified' | 'new';
  book?: string;
};

export type QuoteStore = {
  quotes: StoredQuote[];
  decisions: Record<string, Decision>;
  added: StoredQuote[];
  sources: { key: string; name: string }[];
};

export async function readStore(): Promise<QuoteStore> {
  const [quotesJson, decisionsJson, addedJson] = await Promise.all([
    readFile(QUOTES, 'utf8'),
    readFile(DECISIONS, 'utf8').catch(() => '{}'),
    readFile(ADDED, 'utf8').catch(() => '[]'),
  ]);
  const file = JSON.parse(quotesJson) as { quotes: StoredQuote[]; sources: { key: string; name: string }[] };
  return {
    quotes: file.quotes,
    decisions: JSON.parse(decisionsJson) as Record<string, Decision>,
    added: JSON.parse(addedJson) as StoredQuote[],
    sources: [...file.sources.map(({ key, name }) => ({ key, name })), { key: 'added', name: 'Added by you' }],
  };
}

/** What the clock shows: a decision wins over the quote's starting status. */
export function statusOf(q: StoredQuote, decisions: Record<string, Decision>): ReviewStatus {
  return decisions[q.id] ?? (q.status === 'verified' ? 'verified' : 'new');
}

/** Saved sorted by id, one per line, so `git diff` reads well. */
export async function writeDecisions(decisions: Record<string, Decision>): Promise<void> {
  const sorted = Object.fromEntries(Object.entries(decisions).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  await writeFile(DECISIONS, `${JSON.stringify(sorted, null, 2)}\n`);
}

/** One quote per line, as quotes.json is. */
export async function writeAdded(added: StoredQuote[]): Promise<void> {
  const body = added.map((q) => `  ${JSON.stringify(q)}`).join(',\n');
  await writeFile(ADDED, added.length ? `[\n${body}\n]\n` : '[]\n');
}

// ---------- Cleaning and ids: the same as tools/build_quotes.mjs ----------

export function tidy(s: string): string {
  return String(s ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();
}

export function loose(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[‐-―]/g, '-')
    .replace(/\s+/g, ' ');
}

function bare(s: string): string {
  return loose(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/** "HHMM-<10 hex>": the minute plus a hash of the minute and the text's letters. */
export function quoteId(time: string, text: string): string {
  const hash = createHash('sha1')
    .update(`${time}|${bare(text)}`)
    .digest('hex')
    .slice(0, 10);
  return `${time.replace(':', '')}-${hash}`;
}
