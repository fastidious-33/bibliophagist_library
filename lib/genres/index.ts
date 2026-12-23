import { cache } from 'react';
import { sanityClient, isSanityConfigured } from '@/lib/sanity/client';
import { PLACEHOLDER_BOOKS } from '@/lib/sanity/placeholder-books';
import { getAllBooks } from '@/lib/search/sanity';
import { FICTION_TAG, NON_FICTION_TAG, genreSlug, isGenreTag, stampsFor, type GenreBook, type Wing } from './shared';

export * from './shared';

/**
 * Genres, derived from the tags on the books (M1-DESIGN.md). Server-only —
 * client components import './shared' instead.
 *
 * Worked out from the one cached list of every book (getAllBooks, M4 T2b),
 * whichever search backend is running: refreshed when you publish (the
 * Sanity webhook) or once a day, with no Sanity request of their own.
 */

export interface Genre {
  tag: string;
  slug: string;
  count: number;
  stamps: Wing[];
  /** The genres most often found on the same books, most common first. */
  related: string[];
}

const RELATED_LIMIT = 6;

function toArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string' && v.trim() !== '');
  if (typeof value === 'string' && value.trim() !== '') return [value];
  return [];
}

function buildGenres(tagLists: string[][]): Genre[] {
  const stats = new Map<string, { count: number; fiction: number; nonFiction: number; co: Map<string, number> }>();

  for (const raw of tagLists) {
    const tags = Array.from(new Set(raw));
    const isFiction = tags.includes(FICTION_TAG);
    const isNonFiction = tags.includes(NON_FICTION_TAG);
    const genres = tags.filter(isGenreTag);

    for (const tag of genres) {
      let s = stats.get(tag);
      if (!s) {
        s = { count: 0, fiction: 0, nonFiction: 0, co: new Map() };
        stats.set(tag, s);
      }
      s.count++;
      if (isFiction) s.fiction++;
      if (isNonFiction) s.nonFiction++;
      for (const other of genres) {
        if (other !== tag) s.co.set(other, (s.co.get(other) || 0) + 1);
      }
    }
  }

  return Array.from(stats, ([tag, s]) => ({
    tag,
    slug: genreSlug(tag),
    count: s.count,
    stamps: stampsFor(s.count, s.fiction, s.nonFiction),
    related: Array.from(s.co)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, RELATED_LIMIT)
      .map(([other]) => other),
  })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** Every genre, largest first. Throws if Sanity can't be reached. */
export async function getGenres(): Promise<Genre[]> {
  if (!isSanityConfigured || !sanityClient) {
    return buildGenres(PLACEHOLDER_BOOKS.map((b) => toArray(b.tags)));
  }
  return buildGenres((await getAllBooks()).map((b) => b.tags));
}

/** A language other than English on the shelves, with how many books are in it. */
export interface ShelfLanguage {
  name: string;
  count: number;
}

/**
 * Every language on the shelves other than English (the books' Language
 * field), largest first: the genres plan's Language Room. From the same
 * cached book list as the genres. Throws if Sanity can't be reached.
 */
export async function getLanguages(): Promise<ShelfLanguage[]> {
  if (!isSanityConfigured || !sanityClient) return [];
  const counts = new Map<string, number>();
  for (const b of await getAllBooks()) {
    const name = b.language?.trim();
    if (!name || name.toLowerCase() === 'english') continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return Array.from(counts, ([name, count]) => ({ name, count })).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
}

export const getGenreBySlug = cache(async (slug: string): Promise<Genre | undefined> => {
  const genres = await getGenres();
  return genres.find((g) => g.slug === slug);
});

/**
 * Every book carrying `tag`, title order. Throws on a Sanity failure so the
 * genre page shows its error boundary (a 5xx) instead of an empty genre.
 */
export async function getBooksByTag(tag: string): Promise<GenreBook[]> {
  const lower = tag.toLowerCase();
  if (!isSanityConfigured || !sanityClient) {
    return PLACEHOLDER_BOOKS.filter((b) => toArray(b.tags).some((t) => t.toLowerCase() === lower));
  }
  // Case-insensitive, like TSBC's books-by-theme query.
  return (await getAllBooks())
    .filter((b) => b.tags.some((t) => t.toLowerCase() === lower))
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((b) => ({
      _id: b.id,
      bookId: b.bookId,
      title: b.title,
      slug: b.slug,
      author: b.author,
      tags: b.tags,
      coverUrl: b.coverUrl,
      language: b.language,
      year: b.year,
    }));
}

/** What a genre's catalogue card says about its books (the genre page). */
export interface GenreFacts {
  authors: number;
  /** The earliest and latest years the books first appeared, if any have one. */
  years?: [number, number];
  /** Languages on the shelf, most books first. */
  languages: string[];
  /** The author with the most books here, when that's more than one. */
  topAuthor?: { name: string; count: number };
}

export function genreFacts(books: GenreBook[]): GenreFacts {
  const authors = new Map<string, { name: string; count: number }>();
  const languages = new Map<string, number>();
  const years: number[] = [];
  for (const book of books) {
    const name = book.author?.trim();
    if (name) {
      const key = name.toLowerCase();
      const seen = authors.get(key) ?? { name, count: 0 };
      seen.count++;
      authors.set(key, seen);
    }
    if (book.language) languages.set(book.language, (languages.get(book.language) ?? 0) + 1);
    if (book.year) years.push(book.year);
  }
  const top = [...authors.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))[0];
  return {
    authors: authors.size,
    years: years.length > 0 ? [Math.min(...years), Math.max(...years)] : undefined,
    languages: [...languages].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([l]) => l),
    topAuthor: top && top.count > 1 ? top : undefined,
  };
}
