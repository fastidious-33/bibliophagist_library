// Sanity -> Typesense: fetch + transform (M4 T1).
//
// IMPORTANT: this file is a plain-JS twin of lib/typesense/transform.ts,
// which the Next.js webhook route (app/api/sanity-webhook/route.ts) uses.
// This one runs standalone under Node inside the Docker container / the
// manual sync script. If you change the field mapping here, change it there
// too.
//
// It reads the genre families and the series tidying straight from the
// site's own TypeScript (Node 22.18+ reads type-only TypeScript), so the
// index always uses the same lists as the site: no second copy to keep in
// step. The Dockerfile copies those two files into the image.

import { FAMILIES } from '../../lib/genres/families.ts';
import { cleanSeries } from '../../lib/search/catalog-facets.ts';

/** Every field the index needs, from a Sanity book. Twin: BOOK_INDEX_FIELDS in lib/typesense/transform.ts. */
const BOOK_FIELDS = `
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
  // from (tools/copy_covers.mjs). Twin of COVER_URL_GROQ in lib/covers.ts
  // (keep the two the same).
  "coverUrl": coalesce(
    select(
      defined(cover.crop) && defined(cover.asset->metadata.dimensions.width) =>
        cover.asset->url + "?rect="
          + string(round(cover.crop.left * cover.asset->metadata.dimensions.width)) + ","
          + string(round(cover.crop.top * cover.asset->metadata.dimensions.height)) + ","
          + string(round((1 - cover.crop.left - cover.crop.right) * cover.asset->metadata.dimensions.width)) + ","
          + string(round((1 - cover.crop.top - cover.crop.bottom) * cover.asset->metadata.dimensions.height)),
      cover.asset->url
    ),
    coverUrl
  )`;

const SANITY_QUERY = `*[_type == "book" && !(_id in path("drafts.**"))]{${BOOK_FIELDS}}`;

/**
 * Fetch every published book from Sanity via the public GROQ HTTP API. No
 * auth token needed: this project's dataset is read-public.
 */
export async function fetchAllBooksFromSanity({ projectId, dataset }) {
  if (!projectId) {
    throw new Error(
      'Missing Sanity project ID. Set SANITY_PROJECT_ID (or NEXT_PUBLIC_SANITY_PROJECT_ID) in the environment.',
    );
  }
  const url = `https://${projectId}.api.sanity.io/v2024-01-01/data/query/${dataset}?query=${encodeURIComponent(
    SANITY_QUERY,
  )}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Sanity query failed: ${res.status} ${res.statusText}`);
  }
  const { result } = await res.json();
  return result || [];
}

// Normalizes a list field into a real array of non-empty strings. Old data
// or a manual Studio edit can leave a scalar where an array is expected.
function toArray(value) {
  if (Array.isArray(value)) return value.filter((v) => typeof v === 'string' && v.trim() !== '').map((v) => v.trim());
  if (typeof value === 'string' && value.trim() !== '') return [value.trim()];
  return [];
}

// Years are plain strings in Sanity ("1966"); only the first four digits
// are trusted, and a year that isn't there is never made up.
function parseYear(value) {
  if (!value) return undefined;
  const y = String(value).slice(0, 4);
  return /^\d{4}$/.test(y) ? Number(y) : undefined;
}

// Lower-cased, accents removed: Typesense then orders A–Z the way the
// Sanity search's localeCompare does.
function sortKey(title) {
  return title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// Every family any of the book's genres sits in (either wing).
function familiesOf(tags) {
  const names = new Set();
  for (const family of FAMILIES) {
    if (tags.some((tag) => family.genres.includes(tag))) names.add(family.name);
  }
  return [...names];
}

/**
 * Sanity book document -> Typesense document. Always overwrites every
 * field from Sanity (the source of truth).
 */
export function bookToTypesenseDoc(book) {
  if (!book.slug) {
    // A book with no slug can't link to /catalog/[slug]: skip it.
    return null;
  }
  const title = (book.title || '').trim() || '(untitled)';
  const tags = toArray(book.tags);
  const doc = {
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
  // The catalog's year: first published, else the edition year.
  const year = original ?? edition;
  if (year !== undefined) doc.year = year;
  if (typeof book.pages === 'number' && Number.isFinite(book.pages)) doc.pages = Math.round(book.pages);
  if (typeof book.isbn === 'string' && book.isbn.trim()) doc.isbn = book.isbn.replace(/[\s-]/g, '');
  if (typeof book.rating === 'number') doc.rating = book.rating;
  const added = Date.parse(book._createdAt);
  if (Number.isFinite(added)) doc.addedAt = Math.floor(added / 1000);
  return doc;
}
