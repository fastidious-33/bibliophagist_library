import { unstable_cache } from 'next/cache';
import { sanityClient, isSanityConfigured } from '@/lib/sanity/client';
import { PLACEHOLDER_BOOKS } from '@/lib/sanity/placeholder-books';
import { COVER_URL_GROQ } from '@/lib/covers';
import { FAMILIES } from '@/lib/genres/families';
import { BAND_BY_ID, YEAR_BANDS, bandForYear, cleanSeries } from './catalog-facets';
import {
  PAGE_SIZE,
  type BookHit,
  type BooksSearchResponse,
  type FacetCount,
  type FacetField,
  type SearchBook,
} from './types';

/**
 * Catalog search served straight from Sanity, for while Typesense isn't
 * running (see lib/search/index.ts for the switch).
 *
 * The whole catalog's search fields are small (about 400 characters a
 * book), so this loads every book, keeps the list in Next's Data Cache under
 * the `books` tag (in chunks; see loadIndex), and does the text match,
 * filters, facet counts, sorting and paging in memory. The
 * Sanity webhook (app/api/sanity-webhook) revalidates the tag on every
 * publish or delete; the daily revalidate is only a safety net.
 *
 * The same cached list feeds /story (getAllBooks below).
 */

export const BOOKS_TAG = 'books';

/**
 * Books per cached chunk. Next won't cache an entry over 2 MB (it skips it
 * in production and throws in dev), and the whole list would pass that at
 * about 5,000 books; 2,000 books is about 800 KB, with room to spare.
 */
const CHUNK_SIZE = 2000;

// One chunk: the next CHUNK_SIZE books after the id $after, in id order
// (Sanity's recommended way to page through a large set).
const INDEX_QUERY = `*[_type == "book" && defined(slug.current) && _id > $after] | order(_id asc) [0...${CHUNK_SIZE}]{
  _id,
  _createdAt,
  _updatedAt,
  bookId,
  additionalAuthors,
  isbn,
  title,
  author,
  tags,
  series,
  language,
  rating,
  pages,
  publishingDate,
  originalPublicationYear,
  "slug": slug.current,
  // A copied cover (the image field, served from Sanity's CDN, cropped if
  // cropped in the Studio) wins over the Open Library link it was copied
  // from (tools/copy_covers.mjs).
  "coverUrl": ${COVER_URL_GROQ}
}`;

interface RawBook {
  _id: string;
  _createdAt?: string;
  _updatedAt?: string;
  bookId?: string;
  additionalAuthors?: unknown;
  isbn?: string;
  title?: string;
  author?: string;
  tags?: unknown;
  series?: unknown;
  language?: unknown;
  rating?: number;
  pages?: number;
  publishingDate?: string;
  originalPublicationYear?: string | number;
  slug?: string;
  coverUrl?: string;
}

function toArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string' && v.trim() !== '');
  if (typeof value === 'string' && value.trim() !== '') return [value];
  return [];
}

/** The first 4 characters as a year ("1966", "1966-01-01"), else undefined. */
function parseYear(value?: string | number): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const y = String(value).slice(0, 4);
  return /^\d{4}$/.test(y) ? Number(y) : undefined;
}

function toSearchBook(raw: RawBook): SearchBook | null {
  if (!raw.slug) return null;
  const book: SearchBook = {
    id: raw._id,
    title: raw.title || '(untitled)',
    author: raw.author || '',
    tags: toArray(raw.tags),
    slug: raw.slug,
    coverUrl: raw.coverUrl || '',
  };
  if (raw.bookId) book.bookId = raw.bookId;
  const series = cleanSeries(raw.series);
  if (series) book.series = series;
  if (typeof raw.language === 'string' && raw.language.trim()) book.language = raw.language.trim();
  const year = parseYear(raw.publishingDate);
  if (year !== undefined) book.publishingYear = year;
  const originalYear = parseYear(raw.originalPublicationYear);
  if (originalYear !== undefined) book.originalYear = originalYear;
  if (typeof raw.rating === 'number') book.rating = raw.rating;
  if (typeof raw.pages === 'number' && raw.pages > 0) book.pages = raw.pages;
  // M4: the catalog's year (first published, else the edition year), when
  // it was added, co-authors, genre families and ISBN, as in the Typesense
  // index (lib/typesense/transform.ts), so both searches behave alike.
  const catalogYear = originalYear ?? year;
  if (catalogYear !== undefined) book.year = catalogYear;
  const added = Date.parse(raw._createdAt ?? '');
  if (Number.isFinite(added)) book.addedAt = Math.floor(added / 1000);
  const edited = Date.parse(raw._updatedAt ?? '');
  if (Number.isFinite(edited)) book.editedAt = Math.floor(edited / 1000);
  const additional = toArray(raw.additionalAuthors).map((a) => a.trim());
  if (additional.length) book.additionalAuthors = additional;
  const families = FAMILIES.filter((fam) => book.tags.some((t) => fam.genres.includes(t))).map((fam) => fam.name);
  if (families.length) book.families = Array.from(new Set(families));
  if (typeof raw.isbn === 'string' && raw.isbn.trim()) book.isbn = raw.isbn.replace(/[\s-]/g, '');
  return book;
}

interface Chunk {
  books: SearchBook[];
  /** The last id in this chunk, where the next one starts. */
  lastId: string;
  /** A full chunk: there may be more books after it. */
  full: boolean;
}

/**
 * One chunk of the list, cached on its own (keyed by `after`) under the
 * `books` tag. Throws on a Sanity failure rather than returning [] — a
 * thrown call isn't stored, so a blip can never be cached as an empty catalog.
 */
const loadChunk = unstable_cache(
  async (after: string): Promise<Chunk> => {
    // Main store, not the CDN copy: this rebuild runs right after a publish
    // clears the tag, and the CDN can still hold the old version then.
    const raw = (await sanityClient!.withConfig({ useCdn: false }).fetch<RawBook[]>(INDEX_QUERY, { after })) || [];
    return {
      books: raw.map(toSearchBook).filter((b): b is SearchBook => b !== null),
      lastId: raw.length ? raw[raw.length - 1]._id : after,
      full: raw.length === CHUNK_SIZE,
    };
  },
  ['books-search-index-chunk'],
  { tags: [BOOKS_TAG], revalidate: 86400 },
);

/**
 * Every book, chunk by chunk. Each chunk starts after the last id of the one
 * before, so chunks cached at different moments never skip or repeat a book.
 * Under CHUNK_SIZE books (as today) this is one chunk and one query.
 */
async function loadIndex(): Promise<SearchBook[]> {
  const books: SearchBook[] = [];
  let after = '';
  // The cap (100 chunks, 200,000 books) only guards against a loop that never ends.
  for (let i = 0; i < 100; i++) {
    const chunk = await loadChunk(after);
    books.push(...chunk.books);
    if (!chunk.full || chunk.lastId === after) break;
    after = chunk.lastId;
  }
  return books;
}

async function getIndex(): Promise<SearchBook[]> {
  if (!isSanityConfigured || !sanityClient) {
    return PLACEHOLDER_BOOKS.map(toSearchBook).filter((b): b is SearchBook => b !== null);
  }
  return loadIndex();
}

/**
 * Every book in the catalog (with a slug), from the same cached list the
 * search uses. For /story, which needs the whole collection rather than a
 * page of results. Throws if Sanity can't be reached.
 */
export async function getAllBooks(): Promise<SearchBook[]> {
  return getIndex();
}

// ---------------------------------------------------------------------------
// Text matching
// ---------------------------------------------------------------------------

/** Lowercase and strip accents, so "garcia" finds "García". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function tokenize(q: string): string[] {
  return Array.from(new Set(fold(q).split(/\s+/).filter(Boolean)));
}

interface Scored {
  book: SearchBook;
  score: number;
  matched: BookHit['matched'];
}

/**
 * Every token must appear somewhere (title, author or a tag) — AND across
 * tokens, like Typesense's default. Matches at the start of a word score
 * higher than ones inside it, and title beats author beats tags.
 */
/** A typed word and its "starts a word" pattern, built once per search, not once per book. */
interface Token {
  text: string;
  wordStart: RegExp;
  /** Genres only: a hyphen joins words, so "fiction" doesn't start a word
   *  in "Non-Fiction" (backlog #16), while "non" and "sci-fi" still match. */
  genreStart: RegExp;
}

function toTokens(words: string[]): Token[] {
  return words.map((text) => {
    const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return {
      text,
      wordStart: new RegExp(`(^|[^a-z0-9])${escaped}`),
      genreStart: new RegExp(`(^|[^a-z0-9-])${escaped}`),
    };
  });
}

/** A book's searchable text, lowercased and without accents. */
interface FoldedBook {
  title: string;
  author: string;
  series: string;
  tags: string;
  language: string;
  families: string;
}

/**
 * Each book's folded text, kept per server instance by book id, so a search
 * doesn't redo it for every book every time. `stamp` changes whenever the
 * book is edited in Sanity (its _updatedAt), so an edit is folded afresh.
 * Ids of books since deleted linger harmlessly; the map is emptied if it
 * ever grows well past the catalog.
 */
const folded = new Map<string, { stamp: string; text: FoldedBook }>();

function foldedText(book: SearchBook, catalogSize: number): FoldedBook {
  const stamp = `${book.editedAt ?? ''}|${book.title}|${book.author}|${book.language ?? ''}`;
  const kept = folded.get(book.id);
  if (kept?.stamp === stamp) return kept.text;
  if (folded.size > catalogSize * 2 + 100) folded.clear();
  const text: FoldedBook = {
    title: fold(book.title),
    author: fold([book.author, ...(book.additionalAuthors ?? [])].join(' | ')),
    series: fold(book.series ?? ''),
    tags: fold(book.tags.join(' | ')),
    language: fold(book.language ?? ''),
    families: fold((book.families ?? []).join(' | ')),
  };
  folded.set(book.id, { stamp, text });
  return text;
}

function scoreBook(book: SearchBook, words: Token[], catalogSize: number): Scored | null {
  const tokens = words.map((w) => w.text);
  const { title, author, series, tags, language, families } = foldedText(book, catalogSize);

  // An ISBN matches only exactly (digits; dashes and spaces ignored).
  const asIsbn = tokens.join('').replace(/-/g, '');
  if (book.isbn && /^\d{9,12}[\dx]$/i.test(asIsbn)) {
    return asIsbn.toLowerCase() === book.isbn.toLowerCase() ? { book, score: 100, matched: {} } : null;
  }

  let score = 0;
  const titleHits: string[] = [];
  const authorHits: string[] = [];

  for (const { text: token, wordStart, genreStart } of words) {
    let hit = false;
    if (title.includes(token)) {
      score += wordStart.test(title) ? 10 : 4;
      titleHits.push(token);
      hit = true;
    }
    if (author.includes(token)) {
      score += wordStart.test(author) ? 6 : 2;
      authorHits.push(token);
      hit = true;
    }
    if (series.includes(token)) {
      score += wordStart.test(series) ? 5 : 2;
      hit = true;
    }
    // Genres and families match only at the start of one of their words
    // (a hyphenated genre is one word), as Typesense does.
    if (genreStart.test(tags)) {
      score += 3;
      hit = true;
    }
    // The book's language, like a genre ("marathi" finds Marathi books).
    if (genreStart.test(language)) {
      score += 3;
      hit = true;
    }
    if (genreStart.test(families)) {
      score += 2;
      hit = true;
    }
    if (!hit) return null;
  }

  // The whole query as a phrase at the start of the title is the best match.
  if (title.startsWith(tokens.join(' '))) score += 15;

  const matched: BookHit['matched'] = {};
  if (titleHits.length) matched.title = titleHits;
  if (authorHits.length) matched.author = authorHits;
  return { book, score, matched };
}

// ---------------------------------------------------------------------------
// Filters and facets
// ---------------------------------------------------------------------------

interface Filters {
  tags: Set<string>;
  series: Set<string>;
  language: Set<string>;
  bands: string[];
}

function readFilters(searchParams: URLSearchParams): Filters {
  return {
    tags: new Set(searchParams.getAll('tags')),
    series: new Set(
      searchParams
        .getAll('series')
        .map(cleanSeries)
        .filter((s): s is string => s !== undefined),
    ),
    language: new Set(searchParams.getAll('language')),
    bands: searchParams.getAll('band').filter((id) => BAND_BY_ID.has(id)),
  };
}

/** Within a field the selected values are OR'd; across fields, AND'd. */
function passesTags(book: SearchBook, f: Filters): boolean {
  return f.tags.size === 0 || book.tags.some((t) => f.tags.has(t));
}

function passesSeries(book: SearchBook, f: Filters): boolean {
  return f.series.size === 0 || (book.series !== undefined && f.series.has(book.series));
}

function passesLanguage(book: SearchBook, f: Filters): boolean {
  return f.language.size === 0 || (book.language !== undefined && f.language.has(book.language));
}

function passesBands(book: SearchBook, f: Filters): boolean {
  if (f.bands.length === 0) return true;
  if (book.year === undefined) return false;
  const band = bandForYear(book.year);
  return band !== undefined && f.bands.includes(band.id);
}

/** Count values, most common first, then alphabetically. */
function countValues(values: Iterable<string>): FacetCount[] {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  return Array.from(counts, ([value, count]) => ({ value, count })).sort(
    (a, b) => b.count - a.count || a.value.localeCompare(b.value),
  );
}

function facetValues(books: SearchBook[], field: FacetField): FacetCount[] {
  switch (field) {
    case 'tags':
      return countValues(books.flatMap((b) => b.tags));
    case 'series':
      return countValues(books.map((b) => b.series).filter((s): s is string => Boolean(s)));
    case 'language':
      return countValues(books.map((b) => b.language).filter((l): l is string => Boolean(l)));
    case 'year':
      return countValues(books.filter((b) => b.year !== undefined).map((b) => String(b.year)));
  }
}

function bandsPresent(books: SearchBook[]): string[] {
  const present = new Set<string>();
  for (const b of books) {
    if (b.year === undefined) continue;
    const band = bandForYear(b.year);
    if (band) present.add(band.id);
  }
  return YEAR_BANDS.filter((b) => present.has(b.id)).map((b) => b.id);
}

// ---------------------------------------------------------------------------
// Sorting
// ---------------------------------------------------------------------------

const byTitle = (a: Scored, b: Scored) => a.book.title.localeCompare(b.book.title);

/** Books with no year (or no rating) always sink to the end, whichever direction. */
function byNumber(pick: (b: SearchBook) => number | undefined, dir: 1 | -1) {
  return (a: Scored, b: Scored) => {
    const x = pick(a.book);
    const y = pick(b.book);
    if (x === undefined && y === undefined) return byTitle(a, b);
    if (x === undefined) return 1;
    if (y === undefined) return -1;
    return (x - y) * dir || byTitle(a, b);
  };
}

function sortResults(results: Scored[], sortId: string, hasQuery: boolean, hasFilters: boolean): void {
  switch (sortId) {
    case 'rating':
      results.sort(byNumber((b) => b.rating, -1));
      return;
    case 'added':
      results.sort(byNumber((b) => b.addedAt, -1));
      return;
    case 'newest':
      results.sort(byNumber((b) => b.year, -1));
      return;
    case 'oldest':
      results.sort(byNumber((b) => b.year, 1));
      return;
    default:
      // "Best match": by score when searching; with nothing typed, the bare
      // catalog (no filters either) opens on the newest books, and filtered
      // lists go A–Z (as Typesense does).
      results.sort(
        hasQuery ? (a, b) => b.score - a.score || byTitle(a, b) : hasFilters ? byTitle : byNumber((b) => b.addedAt, -1),
      );
  }
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export async function searchBooksInSanity(searchParams: URLSearchParams): Promise<BooksSearchResponse> {
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const tokens = toTokens(tokenize(searchParams.get('q')?.trim() || ''));
  const filters = readFilters(searchParams);

  const index = await getIndex();

  // The text query narrows everything, including the filter options.
  const queried: Scored[] =
    tokens.length === 0
      ? index.map((book) => ({ book, score: 0, matched: undefined }))
      : index.map((book) => scoreBook(book, tokens, index.length)).filter((s): s is Scored => s !== null);

  const results = queried.filter(
    (s) =>
      passesTags(s.book, filters) &&
      passesSeries(s.book, filters) &&
      passesLanguage(s.book, filters) &&
      passesBands(s.book, filters),
  );
  const hasFilters = filters.tags.size + filters.series.size + filters.language.size + filters.bands.length > 0;
  sortResults(results, searchParams.get('sort') || 'relevance', tokens.length > 0, hasFilters);

  const found = results.length;
  const totalPages = Math.max(1, Math.ceil(found / PAGE_SIZE));
  const books: BookHit[] = results
    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    .map(({ book, matched }) => (matched && Object.keys(matched).length > 0 ? { ...book, matched } : { ...book }));

  // Disjunctive options: each filter's list ignores its own selection.
  const passingAllBut = (skip: 'tags' | 'series' | 'language' | 'bands') =>
    queried
      .filter(
        (s) =>
          (skip === 'tags' || passesTags(s.book, filters)) &&
          (skip === 'series' || passesSeries(s.book, filters)) &&
          (skip === 'language' || passesLanguage(s.book, filters)) &&
          (skip === 'bands' || passesBands(s.book, filters)),
      )
      .map((s) => s.book);
  const options = {
    tags: facetValues(passingAllBut('tags'), 'tags').map((f) => f.value),
    series: facetValues(passingAllBut('series'), 'series').map((f) => f.value),
    language: facetValues(passingAllBut('language'), 'language').map((f) => f.value),
    bands: bandsPresent(passingAllBut('bands')),
  };

  return { books, found, page, totalPages, options };
}
