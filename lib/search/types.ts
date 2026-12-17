// Backend-neutral search types. Safe to import from client components —
// nothing here pulls in Sanity or Typesense.

export const PAGE_SIZE = 24;

export interface FacetCount {
  value: string;
  count: number;
}

/** One book as the catalog lists it — the same shape whichever backend answered. */
export interface SearchBook {
  id: string;
  bookId?: string;
  title: string;
  author: string;
  tags: string[];
  /** Series name, tidied by cleanSeries(). */
  series?: string;
  /** The language of the copy on the shelf, e.g. English, Marathi. */
  language?: string;
  /** Year of the edition on the shelf. */
  publishingYear?: number;
  /** Year the book first appeared. */
  originalYear?: number;
  /** Goodreads community average, 0–5. */
  rating?: number;
  /** Page count of the copy on the shelf. */
  pages?: number;
  /**
   * The year the catalog filters and sorts by (M4): first published, else
   * the edition year. Matches /story (lib/story.ts).
   */
  year?: number;
  /** When the book was added (seconds since 1970): "Recently added". */
  addedAt?: number;
  /** When it was last edited in Studio (seconds): the picks shelf shows the latest first. */
  editedAt?: number;
  /** Co-authors, searched along with the author. */
  additionalAuthors?: string[];
  /** The genre families its tags sit in (lib/genres/families.ts), searched too. */
  families?: string[];
  /** Digits only; matched exactly. */
  isbn?: string;
  slug: string;
  coverUrl: string;
}

/** A book plus, when a query is active, which tokens matched in which field. */
export type BookHit = SearchBook & {
  matched?: Partial<Record<'title' | 'author', string[]>>;
};

/** The fields the catalog's filters read (M4: series is a filter again; years come from `year`). */
export const FACET_FIELDS = ['tags', 'series', 'language', 'year'] as const;
export type FacetField = (typeof FACET_FIELDS)[number];

export interface BooksSearchResponse {
  books: BookHit[];
  found: number;
  page: number;
  totalPages: number;
  /**
   * The OPTIONS to render for each filter — not the counts for the current
   * result set. Each field's list reflects every *other* active filter but
   * ignores its own, so selecting Fiction never hides Non-Fiction (which
   * would break multi-select) while selecting a year band does narrow the
   * tags on offer.
   */
  options: {
    tags: string[];
    series: string[];
    language: string[];
    /** Band ids with at least one book under the other active filters. */
    bands: string[];
  };
}

export const EMPTY_RESPONSE = (page: number): BooksSearchResponse => ({
  books: [],
  found: 0,
  page,
  totalPages: 1,
  options: { tags: [], series: [], language: [], bands: [] },
});

/** URL keys the catalog filters on (multi-valued). */
export const FILTER_KEYS = ['tags', 'series', 'language', 'band'] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];
