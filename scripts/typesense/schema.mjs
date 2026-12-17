// Typesense collection schema for the Bibliophagist Library book catalog
// (M4 T1, PLAN.md "M4 — Typesense on Northflank").
//
// The site always talks to the ALIAS `books`. Each full rebuild creates a
// fresh collection (`books_<timestamp>`), fills it, and points the alias at
// it in one step (sync-core.mjs), so deleted books disappear, schema
// changes apply, and nobody ever searches a half-built index.
//
// Fields with filter UI get `facet: true`. Must match lib/search/types.ts
// and lib/typesense/search.ts (T2).

/** The name the site, the webhook and the search key use: an alias. */
export const BOOKS_ALIAS = 'books';
/** Kept for older imports: it now names the alias. */
export const BOOKS_COLLECTION_NAME = BOOKS_ALIAS;
/** Real collections are `books_<timestamp>`; this prefix finds the old ones to drop. */
export const BOOKS_COLLECTION_PREFIX = 'books_';

/** The schema, for a collection of this name. */
export function booksSchema(name) {
  return {
    name,
    fields: [
      { name: 'title', type: 'string' },
      // Lower-cased title, for A–Z when there's no search text.
      { name: 'titleSort', type: 'string', sort: true },
      { name: 'author', type: 'string', facet: true, optional: true },
      { name: 'additionalAuthors', type: 'string[]', optional: true },
      { name: 'series', type: 'string', facet: true, optional: true },
      { name: 'tags', type: 'string[]', facet: true, optional: true },
      // The language of the copy on the shelf (English, Marathi): a filter.
      { name: 'language', type: 'string', facet: true, optional: true },
      // The genre families a book's tags belong to (lib/genres/families.ts),
      // so "mystery" also finds books whose genres sit in that family.
      { name: 'families', type: 'string[]', facet: true, optional: true },
      // The year the catalog filters and sorts by: first published, or the
      // edition year when that's missing (backlog #28, #29). Matches /story.
      { name: 'year', type: 'int32', facet: true, optional: true },
      // The edition year and the first-published year, kept separately.
      { name: 'publishingYear', type: 'int32', facet: true, optional: true },
      { name: 'originalYear', type: 'int32', optional: true },
      { name: 'pages', type: 'int32', optional: true },
      // ISBNs match exactly (no typo tolerance on digits; see search.ts).
      { name: 'isbn', type: 'string', optional: true },
      { name: 'rating', type: 'float', optional: true },
      // When the book was created in Sanity (seconds): "Recently added".
      { name: 'addedAt', type: 'int64', optional: true },
      { name: 'bookId', type: 'string', optional: true, index: false },
      { name: 'slug', type: 'string', index: false },
      { name: 'coverUrl', type: 'string', optional: true, index: false },
    ],
  };
}
