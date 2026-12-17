import { typesenseSearchClient, isTypesenseConfigured, BOOKS_COLLECTION_NAME } from './client';
import type { IndexedBook } from './transform';
import { YEAR_BANDS, BAND_BY_ID, bandForYear, type YearBand } from '@/lib/search/catalog-facets';
import {
  PAGE_SIZE,
  FACET_FIELDS,
  type BookHit,
  type BooksSearchResponse,
  type FacetCount,
  type SearchBook,
} from '@/lib/search/types';

/**
 * Catalog search on Typesense (M4 T2), through the `books` alias with the
 * search-only key. lib/search/index.ts falls back to the Sanity search when
 * this is slow, fails, or the index is empty (mid-rebuild after a restart).
 *
 * The text is searched in this order of weight: title > author (with
 * co-authors) > series > genres (tags) and language > genre families. Tags are matched
 * as whole words, so "fiction" no longer finds Non-Fiction ("Non-Fiction"
 * is indexed as one word). An ISBN matches exactly: no typos, no prefixes.
 */

const QUERY_BY = 'title,author,additionalAuthors,series,tags,language,families,isbn';
const QUERY_BY_WEIGHTS = '10,7,7,5,3,3,2,10';
/** Typos allowed per field: none in ISBNs. */
const NUM_TYPOS = '2,2,2,2,1,1,1,0';
/** Prefix matching per field ("harr" finds Harry): not in ISBNs. */
const PREFIX = 'true,true,true,true,true,true,true,false';

// The year facet is per distinct year; a catalog spanning 1656–2025 can
// easily exceed 50 years, and truncating would drop sparse older years.
const MAX_FACET_VALUES = 250;

/**
 * The fields toSearchBook (below) reads from each hit. Hits return only these,
 * not the whole document; searching still uses QUERY_BY. If the catalog card
 * starts showing another field, add it here too.
 */
const INCLUDE_FIELDS =
  'id,title,author,tags,slug,coverUrl,bookId,series,language,publishingYear,originalYear,year,rating,pages,addedAt';

/** Multi-select filters. Years are filtered through bands instead. */
const SELECTABLE_FIELDS = ['tags', 'series', 'language'] as const;
type SelectableField = (typeof SELECTABLE_FIELDS)[number];

/**
 * Sorts. "Best match" with no search text lists recently added first, or A–Z
 * once filters are chosen (see below). Missing years and ratings go last.
 */
const SORT_BY: Record<string, string | undefined> = {
  relevance: undefined,
  added: 'addedAt:desc',
  rating: 'rating(missing_values: last):desc',
  newest: 'year(missing_values: last):desc,titleSort:asc',
  oldest: 'year(missing_values: last):asc,titleSort:asc',
};

/** The index is empty (rebuilding after a restart): the Sanity search should answer. */
export class TypesenseIndexEmpty extends Error {
  constructor() {
    super('The Typesense index is empty.');
    this.name = 'TypesenseIndexEmpty';
  }
}

function bandClause(band: YearBand): string {
  if (band.min === undefined && band.max !== undefined) return `year:<=${band.max}`;
  if (band.max === undefined && band.min !== undefined) return `year:>=${band.min}`;
  return `year:[${band.min}..${band.max}]`;
}

function fieldClause(searchParams: URLSearchParams, field: SelectableField): string | undefined {
  const values = searchParams.getAll(field).filter((v) => v.trim() !== '');
  if (values.length === 0) return undefined;
  // Backticks so values containing spaces or commas stay one token each.
  const escaped = values.map((v) => `\`${v.replace(/`/g, '')}\``);
  return `${field}:=[${escaped.join(',')}]`;
}

function bandsClause(searchParams: URLSearchParams): string | undefined {
  const ids = searchParams.getAll('band').filter((id) => BAND_BY_ID.has(id));
  if (ids.length === 0) return undefined;
  const parts = ids.map((id) => bandClause(BAND_BY_ID.get(id)!));
  return parts.length === 1 ? parts[0] : `(${parts.join(' || ')})`;
}

/** Every active clause, keyed by its filter, so a facet query can leave one out. */
function collectClauses(searchParams: URLSearchParams): Map<string, string> {
  const clauses = new Map<string, string>();
  for (const field of SELECTABLE_FIELDS) {
    const clause = fieldClause(searchParams, field);
    if (clause) clauses.set(field, clause);
  }
  const bands = bandsClause(searchParams);
  if (bands) clauses.set('band', bands);
  return clauses;
}

function joinExcept(clauses: Map<string, string>, exclude?: string): string {
  return Array.from(clauses.entries())
    .filter(([key]) => key !== exclude)
    .map(([, clause]) => clause)
    .join(' && ');
}

function facetValues(result: unknown, field: string): FacetCount[] {
  const counts = (result as { facet_counts?: { field_name: string; counts?: FacetCount[] }[] })?.facet_counts;
  const match = (counts || []).find((f) => f.field_name === field);
  return (match?.counts || []).map((c) => ({ value: c.value, count: c.count }));
}

/** Per-year facet counts rolled up into the band ids that have books. */
function bandsFromYearFacets(years: FacetCount[]): string[] {
  const present = new Set<string>();
  for (const f of years) {
    const year = Number(f.value);
    if (!Number.isInteger(year) || f.count <= 0) continue;
    const band = bandForYear(year);
    if (band) present.add(band.id);
  }
  return YEAR_BANDS.filter((b) => present.has(b.id)).map((b) => b.id);
}

/** An index document as the catalog's book (the extra index-only fields dropped). */
function toSearchBook(doc: IndexedBook): SearchBook {
  const book: SearchBook = {
    id: doc.id,
    title: doc.title,
    author: doc.author,
    tags: doc.tags ?? [],
    slug: doc.slug,
    coverUrl: doc.coverUrl ?? '',
  };
  if (doc.bookId) book.bookId = doc.bookId;
  if (doc.series) book.series = doc.series;
  if (doc.language) book.language = doc.language;
  if (doc.publishingYear !== undefined) book.publishingYear = doc.publishingYear;
  if (doc.originalYear !== undefined) book.originalYear = doc.originalYear;
  if (doc.year !== undefined) book.year = doc.year;
  if (doc.rating !== undefined) book.rating = doc.rating;
  if (doc.pages !== undefined) book.pages = doc.pages;
  if (doc.addedAt !== undefined) book.addedAt = doc.addedAt;
  return book;
}

/**
 * One multi_search: the results query, plus one facet-only query per
 * actively filtered field (each with its own clause left out), so the
 * filter options stay disjunctive: picking Fiction never hides Non-Fiction.
 * Throws TypesenseIndexEmpty when the index holds no books at all.
 */
export async function searchBooksWithTypesense(searchParams: URLSearchParams): Promise<BooksSearchResponse> {
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  if (!isTypesenseConfigured || !typesenseSearchClient) throw new Error('Typesense is not configured.');

  const text = searchParams.get('q')?.trim() || '';
  const q = text || '*';
  const clauses = collectClauses(searchParams);
  const sortId = searchParams.get('sort') || 'relevance';
  // "Best match" with no search text has nothing to rank by: the bare
  // catalog (no filters either) opens on the newest books; with filters,
  // A–Z. The Sanity search does the same.
  const sortBy = SORT_BY[sortId] ?? (text ? undefined : clauses.size === 0 ? SORT_BY.added : 'titleSort:asc');

  const base = {
    collection: BOOKS_COLLECTION_NAME,
    q,
    query_by: QUERY_BY,
    query_by_weights: QUERY_BY_WEIGHTS,
    num_typos: NUM_TYPOS,
    prefix: PREFIX,
    max_facet_values: MAX_FACET_VALUES,
  };

  const mainFilter = joinExcept(clauses);
  // A field with its own filter gets its options from its own facet query
  // below, so the main query skips it (its result would only be replaced).
  const mainFacets = FACET_FIELDS.filter((field) => !clauses.has(field === 'year' ? 'band' : field));
  const searches: Record<string, unknown>[] = [
    {
      ...base,
      ...(mainFacets.length ? { facet_by: mainFacets.join(',') } : {}),
      page,
      per_page: PAGE_SIZE,
      include_fields: INCLUDE_FIELDS,
      highlight_fields: 'title,author',
      ...(mainFilter ? { filter_by: mainFilter } : {}),
      ...(sortBy ? { sort_by: sortBy } : {}),
    },
  ];
  const extras = Array.from(clauses.keys());
  for (const key of extras) {
    const filter = joinExcept(clauses, key);
    searches.push({
      ...base,
      facet_by: key === 'band' ? 'year' : key,
      page: 1,
      per_page: 0,
      ...(filter ? { filter_by: filter } : {}),
    });
  }

  const response = await typesenseSearchClient.multiSearch.perform({ searches });
  const results = (response.results || []) as unknown[];
  const main = results[0] as {
    hits?: { document: IndexedBook; highlight?: Record<string, { matched_tokens?: string[] }> }[];
    found?: number;
    out_of?: number;
    error?: string;
  };
  if (main?.error) throw new Error(`Typesense search failed: ${main.error}`);
  // `out_of` is how many books the index holds: none means it's mid-rebuild.
  if (!main || main.out_of === 0) throw new TypesenseIndexEmpty();

  const books: BookHit[] = (main.hits || []).map((hit) => {
    const book = toSearchBook(hit.document);
    const highlight = hit.highlight || {};
    const matched: BookHit['matched'] = {};
    if (highlight.title?.matched_tokens?.length) matched.title = highlight.title.matched_tokens;
    if (highlight.author?.matched_tokens?.length) matched.author = highlight.author.matched_tokens;
    return Object.keys(matched).length > 0 ? { ...book, matched } : book;
  });

  const found = main.found || 0;
  const totalPages = Math.max(1, Math.ceil(found / PAGE_SIZE));

  // Each field's options from the main query, overridden by the
  // disjunctive result for any field that has its own filter.
  const options = {
    tags: facetValues(main, 'tags').map((f) => f.value),
    series: facetValues(main, 'series').map((f) => f.value),
    language: facetValues(main, 'language').map((f) => f.value),
    bands: bandsFromYearFacets(facetValues(main, 'year')),
  };
  extras.forEach((key, i) => {
    const result = results[i + 1];
    if (!result) return;
    if (key === 'band') options.bands = bandsFromYearFacets(facetValues(result, 'year'));
    else options[key as SelectableField] = facetValues(result, key).map((f) => f.value);
  });

  return { books, found, page, totalPages, options };
}
