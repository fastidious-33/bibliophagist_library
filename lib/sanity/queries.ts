import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { sanityClient, isSanityConfigured } from './client';
import { PLACEHOLDER_BOOKS } from './placeholder-books';
import type { Book } from './types';
import { COVER_URL_GROQ } from '@/lib/covers';
import { LIBRARIANS_PICK_TAG } from '@/lib/genres/shared';
import { BOOKS_TAG, getAllBooks } from '@/lib/search/sanity';
import type { SearchBook } from '@/lib/search/types';

/**
 * Book reads for the pages (M4 T2b). Everything that only needs what a
 * book card shows (the home page's shelves, the count, the static pages,
 * the sitemap, the random book) is worked out from the ONE cached list of
 * every book (getAllBooks, lib/search/sanity.ts): refreshed when you
 * publish (the Sanity webhook) or once a day, instead of each page asking
 * Sanity again up to once a minute. If Sanity can't be reached and nothing
 * is cached yet, these fall back to the placeholder books, as before.
 *
 * Only the book page's full details (description, notes, publisher, link)
 * aren't in that list; they get their own cache per book, under the same
 * `books` tag, so publishing refreshes them too.
 */

export { LIBRARIANS_PICK_TAG };

// The book page's full details. Sanity filters by slug server-side, so
// only one book comes back.
const BOOK_BY_SLUG_QUERY = `*[_type == "book" && slug.current == $slug][0]{
  _id,
  bookId,
  title,
  "slug": slug.current,
  author,
  series,
  tags,
  language,
  rating,
  publishingDate,
  publisher,
  description,
  link,
  // A copied cover (the image field, served from Sanity's CDN, cropped if
  // cropped in the Studio) wins over the Open Library link it was copied
  // from (tools/copy_covers.mjs).
  "coverUrl": ${COVER_URL_GROQ},
  notes
}`;

function toArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string');
  if (typeof value === 'string' && value.trim() !== '') return [value];
  return [];
}

function normalizeBook(book: Book): Book {
  return { ...book, tags: toArray(book.tags) };
}

/** A book from the shared list, in the shape the pages and cards use. */
function toBook(b: SearchBook): Book {
  return {
    _id: b.id,
    bookId: b.bookId,
    title: b.title,
    slug: b.slug,
    author: b.author,
    tags: b.tags,
    series: b.series,
    language: b.language,
    rating: b.rating,
    publishingDate: b.publishingYear !== undefined ? String(b.publishingYear) : undefined,
    coverUrl: b.coverUrl,
  };
}

/** The shared list, or null when it can't be had (no Sanity, or a failure with nothing cached). */
async function sharedList(): Promise<SearchBook[] | null> {
  if (!isSanityConfigured || !sanityClient) return null;
  try {
    return await getAllBooks();
  } catch (err) {
    console.error('The shared book list could not be loaded; using placeholder data:', err);
    return null;
  }
}

/** Every book with a page, title order (the book pages' static params, the sitemap). */
export async function getBooks(): Promise<Book[]> {
  const list = await sharedList();
  if (!list) return PLACEHOLDER_BOOKS;
  return list.map(toBook).sort((a, b) => a.title.localeCompare(b.title));
}

/**
 * The slugs of the most recently added books, newest first: the book pages
 * built ahead at deploy time (app/catalog/[slug]). The rest are built on
 * their first visit.
 */
export async function getRecentBookSlugs(limit: number): Promise<string[]> {
  const list = await sharedList();
  if (!list) return PLACEHOLDER_BOOKS.slice(0, limit).map((book) => book.slug);
  return [...list]
    .sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0))
    .slice(0, limit)
    .map((book) => book.slug);
}

const loadBookBySlug = unstable_cache(
  async (slug: string): Promise<Book | null> => {
    // Main store, not the CDN copy: a book page rebuilt right after a
    // publish could otherwise get the old version.
    const book = await sanityClient!.withConfig({ useCdn: false }).fetch<Book | null>(BOOK_BY_SLUG_QUERY, { slug });
    return book ? normalizeBook(book) : null;
  },
  ['book-by-slug'],
  { tags: [BOOKS_TAG], revalidate: 86400 },
);

/**
 * One book's full details, cached per book under the `books` tag (so
 * publishing refreshes it) instead of asked of Sanity on every
 * regeneration. Wrapped in React's cache() too, because the book page
 * calls it twice per render (generateMetadata and the page body).
 */
export const getBookBySlug = cache(async (slug: string): Promise<Book | undefined> => {
  if (!isSanityConfigured || !sanityClient) {
    return PLACEHOLDER_BOOKS.find((book) => book.slug === slug);
  }
  // A Sanity failure throws (no placeholder fallback): a failed rebuild then
  // keeps the last good page and tries again, instead of saving a "Not
  // found" page for a book that exists. undefined means it really isn't there.
  return (await loadBookBySlug(slug)) ?? undefined;
});

/** The home page's newest additions: the latest `count` books added. */
export async function getBooksPreview(count: number): Promise<Book[]> {
  const list = await sharedList();
  if (!list) return PLACEHOLDER_BOOKS.slice(0, count);
  return [...list]
    .sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0))
    .slice(0, count)
    .map(toBook);
}

/** Up to `count` Librarian's Picks for the home desk shelf, most recently edited first. */
export async function getLibrariansPicks(count: number): Promise<Book[]> {
  const list = await sharedList();
  if (!list) {
    return PLACEHOLDER_BOOKS.filter((book) => toArray(book.tags).includes(LIBRARIANS_PICK_TAG)).slice(0, count);
  }
  return list
    .filter((b) => b.tags.includes(LIBRARIANS_PICK_TAG))
    .sort((a, b) => (b.editedAt ?? 0) - (a.editedAt ?? 0))
    .slice(0, count)
    .map(toBook);
}

/** How many books have a page; null when it can't be known. */
export async function getBookCount(): Promise<number | null> {
  const list = await sharedList();
  if (list) return list.length;
  return isSanityConfigured ? null : PLACEHOLDER_BOOKS.length;
}

/** A random book's slug, from the shared list (no Sanity request per click). */
export async function getRandomBookSlug(): Promise<string | undefined> {
  const list = (await sharedList()) ?? PLACEHOLDER_BOOKS.map((b) => ({ slug: b.slug }));
  if (list.length === 0) return undefined;
  return list[Math.floor(Math.random() * list.length)]?.slug;
}
