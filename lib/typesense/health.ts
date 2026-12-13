import { getAllBooks } from '@/lib/search/sanity';
import { BOOKS_COLLECTION_NAME, isTypesenseConfigured, typesenseSearchClient } from './client';

/**
 * Is Typesense answering, and does it hold every book? (M4 T3) Used by the
 * morning run (a problem becomes one line in the librarian's digest) and by
 * /api/health. Asks with the site's own search-only key, as the catalog
 * does, and compares its count with the shared cached list of books.
 *
 * - null: Typesense isn't set up here (previews, laptops): nothing to check.
 * - ok: answering, with the same number of books as Sanity.
 * - a problem, in plain words: the catalog is meanwhile served by the
 *   Sanity search, so visitors don't notice; this is so you do.
 */
export type TypesenseHealth = { ok: true; books: number } | { ok: false; problem: string } | null;

export async function checkTypesense(): Promise<TypesenseHealth> {
  if (!isTypesenseConfigured || !typesenseSearchClient) return null;

  let indexed: number;
  try {
    const result = await typesenseSearchClient
      .collections(BOOKS_COLLECTION_NAME)
      .documents()
      .search({ q: '*', query_by: 'title', per_page: 0 });
    indexed = result.found ?? 0;
  } catch (error) {
    console.error('Health: Typesense did not answer', error);
    return {
      ok: false,
      problem:
        'Search (Typesense) isn’t answering. The catalog is using the slower Sanity search meanwhile. Check the service on Northflank.',
    };
  }

  let expected: number;
  try {
    expected = (await getAllBooks()).length;
  } catch {
    // Can't compare without Sanity; Typesense itself answered.
    return { ok: true, books: indexed };
  }

  if (indexed === 0) {
    return {
      ok: false,
      problem: `Search (Typesense) is empty: it should hold ${expected} books. The catalog is using the Sanity search meanwhile. Restart the service on Northflank, or run npm run sync:typesense.`,
    };
  }
  if (indexed !== expected) {
    return {
      ok: false,
      problem: `Search (Typesense) holds ${indexed} books but Sanity has ${expected}. Run npm run sync:typesense to rebuild it.`,
    };
  }
  return { ok: true, books: indexed };
}
