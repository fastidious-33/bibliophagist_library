'use client';

import { useMemo } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import BookCard from '@/components/BookCard';
import Pagination from '@/components/Pagination';
import { useUrlPage } from '@/hooks/useUrlPage';
import type { GenreBook } from '@/lib/genres/shared';
import { PAGE_SIZE } from '@/lib/search/types';

/** The shelf's orders. Title is the default and stays out of the address. */
const SORTS = [
  { id: 'title', label: 'Title' },
  { id: 'author', label: 'Author' },
  { id: 'oldest', label: 'Oldest' },
  { id: 'newest', label: 'Newest' },
] as const;
type SortId = (typeof SORTS)[number]['id'];

const byTitle = (a: GenreBook, b: GenreBook) => a.title.localeCompare(b.title);

/** Books without a year go last either way, in title order. */
function byYear(direction: 1 | -1) {
  return (a: GenreBook, b: GenreBook) => {
    if (a.year === undefined || b.year === undefined) {
      return (a.year === undefined ? 1 : 0) - (b.year === undefined ? 1 : 0) || byTitle(a, b);
    }
    return (a.year - b.year) * direction || byTitle(a, b);
  };
}

const COMPARE: Record<SortId, (a: GenreBook, b: GenreBook) => number> = {
  title: byTitle,
  author: (a, b) => (a.author ?? '').localeCompare(b.author ?? '') || byTitle(a, b),
  oldest: byYear(1),
  newest: byYear(-1),
};

/**
 * Every book in a genre, paged in the browser — the largest genres are
 * around a hundred books, small enough to send in full. Same pattern as
 * TSBC's ThemeBooksList: URL-driven paging (hooks/useUrlPage.ts), 24 a
 * page to match /catalog. Sorted by title, author, or the year each first
 * appeared; the sort is in the address (?sort=), so a sorted shelf can be
 * shared, and changing it goes back to the first page.
 */
export default function GenreBooksList({ books, genreName }: { books: GenreBook[]; genreName: string }) {
  const { page, setPage } = useUrlPage();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const asked = searchParams.get('sort');
  const sort: SortId = SORTS.some((s) => s.id === asked) ? (asked as SortId) : 'title';

  const sorted = useMemo(() => [...books].sort(COMPARE[sort]), [books, sort]);

  const setSort = (next: SortId) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'title') params.delete('sort');
    else params.set('sort', next);
    params.delete('page');
    const query = params.toString();
    window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
  };

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageBooks = sorted.slice(start, start + PAGE_SIZE);

  return (
    <>
      {books.length > 1 && (
        <div className="genre-sort" role="group" aria-label="Sort the books">
          <span className="genre-sort-label" aria-hidden="true">
            Sort
          </span>
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`inbox-chip${sort === s.id ? ' is-on' : ''}`}
              aria-pressed={sort === s.id}
              onClick={() => setSort(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      <div className="catalog-strip">
        {pageBooks.map((book) => (
          <BookCard
            key={book._id}
            slug={book.slug}
            title={book.title}
            author={book.author}
            coverUrl={book.coverUrl}
            bookId={book.bookId}
            tags={book.tags}
          />
        ))}
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setPage}
        ariaLabel={`${genreName} pages`}
      />
    </>
  );
}
