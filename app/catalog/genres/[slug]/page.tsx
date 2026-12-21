import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import BookCard from '@/components/BookCard';
import Painting from '@/components/Painting';
import Breadcrumbs, { BROWSE, CATALOG, GENRES } from '@/components/Breadcrumbs';
import PageIndex from '@/components/PageIndex';
import {
  LIBRARIANS_PICK_TAG,
  WING_LABEL,
  genreFacts,
  genreSlug,
  getBooksByTag,
  getGenreBySlug,
  getGenres,
  type Genre,
  type GenreBook,
} from '@/lib/genres';
import { OTHER_FAMILY, familyOf } from '@/lib/genres/families';
import { GENRE_CONTENT, defaultPaintingSlot } from '@/lib/genres/content';
import GenreBooksList from './GenreBooksList';

// Built like TSBC's theme pages (app/initiatives/[slug]/[instance] there):
// ISR, one static page per genre, paging in the browser.
// Publishing refreshes this page at once (the `books` tag); the day is only
// a backstop. A Sanity error throws, so a failed rebuild keeps the last good page.
export const revalidate = 86400;

const PICKS_LIMIT = 6;

export async function generateStaticParams() {
  // A Sanity blip at build time shouldn't fail the build — the pages then
  // render on first visit instead.
  try {
    const genres = await getGenres();
    return genres.map((g) => ({ slug: g.slug }));
  } catch (err) {
    console.error('Could not list genres at build time; they will render on demand:', err);
    return [];
  }
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await props.params;
  const genre = await getGenreBySlug(slug);
  if (!genre) return { title: 'Not found' };
  const intro = GENRE_CONTENT[genre.tag]?.intro?.[0];
  return {
    title: genre.tag,
    description: intro || `${genre.count} ${genre.count === 1 ? 'book' : 'books'} filed under ${genre.tag}.`,
  };
}

/** "Fiction · Literary": each wing the genre sits in, with its family there. */
function cardHeadings(genre: Genre): string[] {
  return genre.stamps.map((wing) => `${WING_LABEL[wing]} · ${familyOf(wing, genre.tag)?.name ?? OTHER_FAMILY}`);
}

/**
 * The genre as a card from a library's card catalogue: its wings and
 * families along the top, a red rule, the name, what's on the shelf
 * (worked out from the books), "See also" for the genres most often
 * shelved with it, and the hole the drawer's rod runs through.
 */
function GenreCard({ genre, books }: { genre: Genre; books: GenreBook[] }) {
  const facts = genreFacts(books);
  const headings = cardHeadings(genre);
  const counts = [
    `${books.length} ${books.length === 1 ? 'book' : 'books'}`,
    facts.authors > 0 && `${facts.authors} ${facts.authors === 1 ? 'author' : 'authors'}`,
    facts.years && (facts.years[0] === facts.years[1] ? `${facts.years[0]}` : `${facts.years[0]}–${facts.years[1]}`),
  ].filter(Boolean);

  return (
    <article className="genre-card" aria-labelledby="genre-card-name">
      {headings.length > 0 && <p className="genre-card-head">{headings.join('  /  ')}</p>}
      <h1 id="genre-card-name" className="genre-card-name">
        {genre.tag}
      </h1>
      <p className="genre-card-line">{counts.join(' · ')}</p>
      {facts.languages.length > 0 && <p className="genre-card-line">In {facts.languages.join(', ')}</p>}
      {facts.topAuthor && (
        <p className="genre-card-line">
          Most on the shelf: {facts.topAuthor.name} ({facts.topAuthor.count})
        </p>
      )}
      {genre.related.length > 0 && (
        <nav className="genre-card-see" aria-labelledby="shelved-with">
          <h2 id="shelved-with" className="genre-card-see-label">
            See also
          </h2>
          <ul>
            {genre.related.map((tag) => (
              <li key={tag}>
                <Link href={`/catalog/genres/${genreSlug(tag)}`}>{tag}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <span className="genre-card-hole" aria-hidden="true" />
    </article>
  );
}

export default async function GenrePage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const genre = await getGenreBySlug(slug);
  if (!genre) notFound();

  const books = await getBooksByTag(genre.tag);
  const content = GENRE_CONTENT[genre.tag];
  const picks = books.filter((b) => b.tags?.includes(LIBRARIANS_PICK_TAG)).slice(0, PICKS_LIMIT);

  return (
    <section className="section section--flush">
      <Breadcrumbs trail={[BROWSE, CATALOG, GENRES, { label: genre.tag }]} />
      <div className="genre-hero">
        <Painting
          slot={defaultPaintingSlot(genre.stamps)}
          override={content?.painting}
          priority
          sizes="(max-width: 760px) 100vw, 420px"
        />

        <div>
          <GenreCard genre={genre} books={books} />
          {content?.intro?.map((para, i) => (
            <p key={i} className="prose prose-lg genre-intro">
              {para}
            </p>
          ))}
        </div>
      </div>

      {/* Phones only: a short page on wider screens. */}
      <PageIndex
        phoneOnly
        items={[
          ...(genre.related.length > 0 ? [{ id: 'shelved-with', label: 'See also' }] : []),
          ...(picks.length > 0 ? [{ id: 'genre-picks', label: 'Librarian’s picks' }] : []),
          { id: 'on-the-shelf', label: 'On the shelf' },
        ]}
      />

      {picks.length > 0 && (
        <div className="subsection">
          <h2 id="genre-picks" className="subhead">
            Librarian&rsquo;s picks
          </h2>
          <div className="catalog-strip">
            {picks.map((book) => (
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
        </div>
      )}

      <div className="subsection">
        <h2 id="on-the-shelf" className="subhead">
          On the shelf
        </h2>
        {books.length === 0 ? (
          <div className="catalog-empty">
            <p>No books carry this tag right now &mdash; they&rsquo;ll show up here once they do.</p>
          </div>
        ) : (
          <Suspense fallback={<p className="catalog-count">Loading…</p>}>
            <GenreBooksList books={books} genreName={genre.tag} />
          </Suspense>
        )}
      </div>

      <div className="back-row">
        <div className="btn-row btn-row--center">
          <Link href="/catalog/genres" className="btn btn-secondary">
            &larr; All genres
          </Link>
          <Link href={`/catalog?tags=${encodeURIComponent(genre.tag)}`} className="btn btn-secondary">
            Search and filter within the catalog &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}
