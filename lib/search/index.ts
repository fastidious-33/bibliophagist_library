import { isTypesenseConfigured, SEARCH_TIMEOUT_MS } from '@/lib/typesense/client';
import { searchBooksWithTypesense, TypesenseIndexEmpty } from '@/lib/typesense/search';
import { searchBooksInSanity } from './sanity';
import type { BooksSearchResponse } from './types';

// getAllBooks reads Sanity's cached list whichever backend searches; the
// story of the shelves (/story) needs every book, not a page of results.
export { BOOKS_TAG, getAllBooks } from './sanity';
export * from './types';

/** Gives up on a promise after `ms`, so a hung connection can't hold a search. */
function within<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Typesense took longer than ${ms} ms.`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * The one catalog search (M4 T2). Shared by the API route (called from the
 * client on every interaction) and app/catalog/page.tsx (the SSR first
 * paint).
 *
 * Typesense when it's configured (production only: TYPESENSE_HOST and
 * TYPESENSE_SEARCH_KEY). If it doesn't answer within about 1.5 seconds,
 * fails, or its index is empty (rebuilding after a restart), that search is
 * answered by the Sanity search instead, from its cached list, so visitors
 * never see an empty or broken catalog. Both return the same shape, with
 * the same filters and sorts.
 */
// After Typesense fails or times out, skip it for this long and go straight
// to the Sanity search, so a sleeping or down Typesense doesn't cost every
// search the full wait. Each server instance keeps its own note (nothing is
// shared between instances); the next search after the pause tries again.
const PAUSE_MS = 2 * 60 * 1000;
let skipTypesenseUntil = 0;

/** Longest search text, in characters and in words, that either search looks at. */
const MAX_QUERY_CHARS = 100;
const MAX_QUERY_WORDS = 10;

/**
 * A copy of the search with its text cut to a sensible length, so a pasted
 * essay can't make either search do pointless work. Real searches are far
 * shorter, so they're unchanged.
 */
function limitQuery(searchParams: URLSearchParams): URLSearchParams {
  const q = searchParams.get('q');
  if (!q) return searchParams;
  const limited = q.trim().slice(0, MAX_QUERY_CHARS).split(/\s+/).slice(0, MAX_QUERY_WORDS).join(' ');
  if (limited === q) return searchParams;
  const copy = new URLSearchParams(searchParams);
  copy.set('q', limited);
  return copy;
}

export async function searchBooks(rawParams: URLSearchParams): Promise<BooksSearchResponse> {
  const searchParams = limitQuery(rawParams);
  if (!isTypesenseConfigured || Date.now() < skipTypesenseUntil) {
    return searchBooksInSanity(searchParams);
  }
  try {
    return await within(searchBooksWithTypesense(searchParams), SEARCH_TIMEOUT_MS + 250);
  } catch (error) {
    // An empty index (rebuilding after a restart) falls back on its own and
    // doesn't start the pause.
    if (!(error instanceof TypesenseIndexEmpty)) {
      skipTypesenseUntil = Date.now() + PAUSE_MS;
      console.warn('Catalog search: Typesense unavailable, using the Sanity search for 2 minutes.', error);
    }
    return searchBooksInSanity(searchParams);
  }
}
