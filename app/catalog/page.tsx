import type { Metadata } from 'next';
import { Suspense } from 'react';
import { unstable_cache } from 'next/cache';
import Link from 'next/link';
import CatalogBrowser from './CatalogBrowser';
import Painting from '@/components/Painting';
import Breadcrumbs, { BROWSE } from '@/components/Breadcrumbs';
import RandomBookLink from '@/components/RandomBookLink';
import { searchBooks, BOOKS_TAG, FILTER_KEYS } from '@/lib/search';

export const metadata: Metadata = {
  title: 'Catalog',
};

// Plain views (no typed search) are kept for 12 hours, keyed by their query
// string. A publish clears them through the same `books` tag as the list.
// The name outlives deploys, so bump its version whenever the shape of a
// search result changes (v2: the language filter): otherwise an answer
// saved by the old code is handed to the new one.
const cachedSearch = unstable_cache(
  (query: string) => searchBooks(new URLSearchParams(query)),
  ['catalog-first-search-v2'],
  { tags: [BOOKS_TAG], revalidate: 43200 },
);

function toArray(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') return [value];
  return [];
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolved = await searchParams;

  // Rebuild the exact query string the client would send, so the SSR first
  // paint and the client's first fetch agree on state. CatalogBrowser no
  // longer takes initialQuery/initialFilters — it reads all of that from
  // the URL itself, which is the single source of truth now.
  const usp = new URLSearchParams();
  const q = typeof resolved.q === 'string' ? resolved.q : '';
  if (q) usp.set('q', q);

  FILTER_KEYS.forEach((key) => {
    toArray(resolved[key]).forEach((v) => usp.append(key, v));
  });

  const sort = typeof resolved.sort === 'string' ? resolved.sort : '';
  if (sort) usp.set('sort', sort);

  usp.set('page', typeof resolved.page === 'string' ? resolved.page : '1');

  // No genre shelf here (removed 2026-11-30): genres are a Tags filter in
  // the search slip, and have their own pages (/catalog/genres).
  // Typed searches are endless, so they skip the cache.
  const initialData = q.trim() ? await searchBooks(usp) : await cachedSearch(usp.toString());

  return (
    <section className="section section--flush">
      <Breadcrumbs trail={[BROWSE, { label: 'Catalog' }]} />
      <div className="section-heading">
        <div className="heading-with-action">
          <h1>The catalog</h1>
          <RandomBookLink iconOnly />
        </div>
      </div>

      <div className="genre-hero">
        <Painting slot="catalog" priority sizes="(max-width: 760px) 100vw, 420px" />
        <div>
          <p className="prose prose-lg">
            Every book on the shelves, by title, author or tag. Search for something particular, or pull a book at
            random and see where it takes you.
          </p>
          <p className="prose">
            My mom&rsquo;s Marathi books are on these shelves too. Search them in English letters or in Devanagari.
          </p>
        </div>
      </div>

      <div className="subsection catalog-results" id="catalog-results">
        <Suspense fallback={<p className="catalog-count">Loading…</p>}>
          <CatalogBrowser initialData={initialData} initialSearch={usp.toString()} />
        </Suspense>
      </div>

      <div className="back-row">
        <Link href="/story" className="read-link">
          The story of the shelves: what this library is made of &rarr;
        </Link>
      </div>
    </section>
  );
}
