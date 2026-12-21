import Link from 'next/link';
import type { Metadata } from 'next';
import Painting from '@/components/Painting';
import Breadcrumbs, { BROWSE, CATALOG } from '@/components/Breadcrumbs';
import PageIndex from '@/components/PageIndex';
import { getGenres } from '@/lib/genres';
import { buildLibraryPlan } from '@/lib/genres/plan';
import LibraryPlan from './LibraryPlan';

// Publishing refreshes this page at once (the `books` tag); the day is only
// a backstop. A Sanity error throws, so a failed rebuild keeps the last good page.
export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Genres',
  description: 'Every genre on the shelves, Fiction and Non-Fiction, with how many books each holds.',
};

export default async function GenresIndexPage() {
  const genres = await getGenres();
  const byName = [...genres].sort((a, b) => a.tag.localeCompare(b.tag));

  const plan = buildLibraryPlan(byName);

  return (
    <section className="section section--flush">
      <Breadcrumbs trail={[BROWSE, CATALOG, { label: 'Genres' }]} />
      <div className="section-heading">
        <h1>Genres</h1>
        <span className="section-count">{genres.length} genres</span>
      </div>

      <div className="genre-hero">
        <Painting slot="genresIndex" priority sizes="(max-width: 760px) 100vw, 420px" />
        <p className="prose prose-lg">
          Every tag on the shelves has a page of its own, and a place in the plan below. Most genres live on one side of
          the library; a few &mdash; Indian Authors, Translated Works &mdash; stand in the Hall between the two.
        </p>
      </div>

      <PageIndex
        items={[
          ...(plan.fiction.length > 0 ? [{ id: 'fiction', label: 'Fiction' }] : []),
          { id: 'hall', label: 'The Hall' },
          ...(plan.nonFiction.length > 0 ? [{ id: 'non-fiction', label: 'Non-Fiction' }] : []),
        ]}
      />

      <div className="subsection">
        <LibraryPlan plan={plan} />
      </div>

      <div className="back-row">
        <Link href="/catalog" className="btn btn-secondary">
          &larr; Back to the catalog
        </Link>
      </div>
    </section>
  );
}
