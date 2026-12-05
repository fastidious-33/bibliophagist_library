import type { PaintingSlot } from './paintings';
import { LIBRARIANS_PICK_TAG } from './genres/shared';

/**
 * Everything under "Browse": the /browse page's cards and the footer's
 * Browse column both read from here, so they never drift apart.
 * Each card reuses its destination's painting.
 */
export type BrowseLink = {
  href: string;
  title: string;
  blurb: string;
  slot: PaintingSlot;
};

/** In this order on /browse and in the footer's Browse column (Map keepers K5). */
export const BROWSE_LINKS: BrowseLink[] = [
  {
    href: '/story',
    title: 'The Story of the Shelves',
    blurb: 'What the library is made of, counted.',
    slot: 'story',
  },
  {
    href: '/borrow',
    title: 'How to borrow',
    blurb: 'Three steps, seven rules, ten rights.',
    slot: 'borrow',
  },
  {
    href: '/catalog',
    title: 'Search the catalog',
    blurb: 'Every book on the shelves, by title, author or tag.',
    slot: 'catalog',
  },
  {
    href: `/catalog?${new URLSearchParams({ tags: LIBRARIANS_PICK_TAG })}`,
    title: 'Librarian’s Picks',
    blurb: 'The books I’d hand you first.',
    slot: 'browsePicks',
  },
  {
    href: '/catalog/genres',
    title: 'Genres',
    blurb: 'Every shelf, by theme.',
    slot: 'genresIndex',
  },
];

/**
 * The Book Map's card: last on /browse only (Map keepers K5). Not in the
 * footer's Browse column, which keeps its own Book Map column.
 */
export const BOOK_MAP_LINK: BrowseLink = {
  href: '/map',
  title: 'The Book Map',
  blurb: 'Bookshops, libraries, raddiwalas and book clubs in Pune and Goa.',
  slot: 'map',
};

/** Paths that sit under Browse, for the header's highlight. */
export const BROWSE_SECTIONS = ['/browse', '/catalog', '/story', '/borrow', '/map'];
