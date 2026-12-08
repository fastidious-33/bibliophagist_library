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
export async function searchBooks(searchParams: URLSearchParams): Promise<BooksSearchResponse> {
  if (!isTypesenseConfigured) return searchBooksInSanity(searchParams);
  try {
    return await within(searchBooksWithTypesense(searchParams), SEARCH_TIMEOUT_MS + 250);
  } catch (error) {
    if (!(error instanceof TypesenseIndexEmpty)) {
      console.warn('Catalog search: Typesense unavailable, using the Sanity search.', error);
    }
    return searchBooksInSanity(searchParams);
  }
}
