import { COVER_URL_GROQ } from '@/lib/covers';
import { FAMILIES } from '@/lib/genres/families';
import { cleanSeries } from '@/lib/search/catalog-facets';

// IMPORTANT: this is a TypeScript twin of scripts/typesense/transform.mjs
// (which runs standalone under plain Node, in the sync container and the
// manual script). Keep the field mapping identical in both places.

/**
 * Every field the index needs from a Sanity book (M4 T1). The webhook's
 * single-book query uses this, so it can't drift from the transform.
 * Twin: BOOK_FIELDS in scripts/typesense/transform.mjs.
 */
export const BOOK_INDEX_FIELDS = `
  _id,
  _createdAt,
  bookId,
  title,
  author,
  additionalAuthors,
  series,
  tags,
  language,
  rating,
  pages,
  isbn,
  publishingDate,
  originalPublicationYear,
  "slug": slug.current,
  // A copied cover (the image field, served from Sanity's CDN, cropped if
  // cropped in the Studio) wins over the Open Library link it was copied
  // from (tools/copy_covers.mjs).
  "coverUrl": ${COVER_URL_GROQ}`;

/** A document in the Typesense index (scripts/typesense/schema.mjs). */
export interface IndexedBook {
  id: string;
  title: string;
  titleSort: string;
  author: string;
  additionalAuthors?: string[];
  series?: string;
  tags: string[];
  language?: string;
  families?: string[];
  year?: number;
  publishingYear?: number;
  originalYear?: number;
  pages?: number;
  isbn?: string;
  rating?: number;
  addedAt?: number;
  bookId?: string;
  slug: string;
  coverUrl: string;
}

interface SanityBookForIndex {
  _id: string;
  _createdAt?: string;
  bookId?: string;
  title?: string;
  author?: string;
  additionalAuthors?: unknown;
  series?: unknown;
  tags?: unknown;
  language?: unknown;
  rating?: number;
  pages?: number;
  isbn?: string;
  publishingDate?: string;
  originalPublicationYear?: string;
  slug?: string;
  coverUrl?: string;
}

function toArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map((v) => v.trim());
  }
  if (typeof value === 'string' && value.trim() !== '') return [value.trim()];
  return [];
}

function parseYear(value?: string): number | undefined {
  if (!value) return undefined;
  const y = String(value).slice(0, 4);
  return /^\d{4}$/.test(y) ? Number(y) : undefined;
}

function sortKey(title: string): string {
  return title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function familiesOf(tags: string[]): string[] {
  const names = new Set<string>();
  for (const family of FAMILIES) {
    if (tags.some((tag) => family.genres.includes(tag))) names.add(family.name);
  }
  return [...names];
}

export function bookToTypesenseDoc(book: SanityBookForIndex): IndexedBook | null {
  if (!book.slug) return null;
  const title = (book.title || '').trim() || '(untitled)';
  const tags = toArray(book.tags);
  const doc: IndexedBook = {
    id: book._id,
    title,
    titleSort: sortKey(title),
    author: book.author || '',
    tags,
    slug: book.slug,
    coverUrl: book.coverUrl || '',
  };
  const additional = toArray(book.additionalAuthors);
  if (additional.length) doc.additionalAuthors = additional;
  const series = cleanSeries(book.series);
  if (series) doc.series = series;
  const families = familiesOf(tags);
  if (families.length) doc.families = families;
  if (typeof book.language === 'string' && book.language.trim()) doc.language = book.language.trim();
  if (book.bookId) doc.bookId = book.bookId;
  const edition = parseYear(book.publishingDate);
  const original = parseYear(book.originalPublicationYear);
  if (edition !== undefined) doc.publishingYear = edition;
  if (original !== undefined) doc.originalYear = original;
  const year = original ?? edition;
  if (year !== undefined) doc.year = year;
  if (typeof book.pages === 'number' && Number.isFinite(book.pages)) doc.pages = Math.round(book.pages);
  if (typeof book.isbn === 'string' && book.isbn.trim()) doc.isbn = book.isbn.replace(/[\s-]/g, '');
  if (typeof book.rating === 'number') doc.rating = book.rating;
  const added = Date.parse(book._createdAt ?? '');
  if (Number.isFinite(added)) doc.addedAt = Math.floor(added / 1000);
  return doc;
}
