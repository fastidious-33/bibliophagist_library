import Link from 'next/link';
import { getBooksPreview, getBookCount, getLibrariansPicks } from '@/lib/sanity';
import BookCard from '@/components/BookCard';
import Painting from '@/components/Painting';
import BookshelfWall from '@/components/BookshelfWall';
import CastleDoor from '@/components/CastleDoor';
import DoorInside from '@/components/DoorInside';
import PageIndex from '@/components/PageIndex';
import ClockPage from '@/components/literary-clock/ClockPage';
import { HomeMap } from '@/components/HomeMap';
import type { MapPin } from '@/lib/home-map';
import { PAINTINGS } from '@/lib/paintings';
import { getAllPlaces, getRegions } from '@/lib/places';

const DOOR_SIZES = '(max-width: 760px) 300px, 340px';

// Publishing already refreshes everything here (the `books` and `places`
// tags). This hourly rebuild is the safety net: if Sanity can't be reached
// during a rebuild, the page falls back to placeholder books, and this
// puts the real ones back within the hour. Not a day, like the book pages,
// because those keep their last good copy instead of falling back.
export const revalidate = 3600;

const DESK_SIZE = 6;

/**
 * A pin for each region of The Book Map, with how many of its places are
 * open (both cached for a day: lib/places.ts). If the places can't be
 * read, the pins still show, without a count.
 */
async function mapPins(): Promise<MapPin[]> {
  const regions = await getRegions();
  let counts: Map<string, number> | null = null;
  try {
    counts = new Map();
    for (const place of await getAllPlaces()) {
      if (place.closed || !place.region) continue;
      counts.set(place.region.slug, (counts.get(place.region.slug) ?? 0) + 1);
    }
  } catch (err) {
    console.error('Places fetch failed for the home map:', err);
    counts = null;
  }
  return regions.map((r) => ({ slug: r.slug, name: r.name, count: counts ? (counts.get(r.slug) ?? 0) : null }));
}

// The vision page (M1-DESIGN.md). Copy is hardcoded for M1 and moves to a
// Sanity `page` document in M2.
export default async function HomePage() {
  const [picks, bookCount, pins] = await Promise.all([getLibrariansPicks(DESK_SIZE), getBookCount(), mapPins()]);

  // Until any book carries the Librarian's Pick tag, the desk shows the
  // newest additions instead — and says so — so the page is never bookless.
  const hasPicks = picks.length > 0;
  const deskBooks = hasPicks ? picks : await getBooksPreview(DESK_SIZE);

  return (
    <>
      {/* Phones only: the home page has no index on wider screens. */}
      <PageIndex
        phoneOnly
        items={[
          { id: 'clock-heading', label: 'The quotes clock' },
          { id: 'doors-heading', label: 'Which way in?' },
          { id: 'map-heading', label: 'The Book Map' },
          ...(deskBooks.length > 0
            ? [{ id: 'desk-heading', label: hasPicks ? 'On the librarian’s desk' : 'Recently shelved' }]
            : []),
        ]}
      />

      <section className="vision">
        <Painting slot="homeHero" className="vision-painting" priority emptyFrame />

        <div className="vision-copy">
          <h1 className="vision-title">Home of a Bibliophagist</h1>
          <p className="vision-etymology">
            <i>biblio</i>: book &middot; <i>phage</i>: eat &mdash; literally, a devourer of books.
          </p>

          <p>
            Reading has been the one constant in my life. My retirement plan has always been the same: a room full of
            books, a comfy armchair, a rug, a fireplace, and jazz drifting from a gramophone in the corner.
          </p>
          <p>
            This library is that room, started early:{' '}
            {/* getBookCount() returns null if the count query fails, so a
                Sanity blip reads vaguer instead of wrong. */}
            {bookCount !== null ? <strong>{bookCount} books</strong> : 'hundreds of books'} &mdash; mostly fiction, with
            plenty of strays &mdash; catalogued, shelved, and open for lending.
          </p>
          <p>
            Wander the shelves, pull out whatever catches your eye, and ask to borrow it.{' '}
            <em>Let&rsquo;s read together!</em>
          </p>
        </div>
      </section>

      <section className="section quotes-clock">
        <h2 id="clock-heading" className="home-title">
          The quotes clock
        </h2>
        <p className="home-line">Why read the time off a dial? Every minute of the day, told by a line from a book.</p>
        <ClockPage bookBase="/catalog" />
      </section>

      <section className="section doors-room" aria-labelledby="doors-heading">
        <h2 id="doors-heading" className="home-title">
          Which way in?
        </h2>
        <p className="home-line">Pick a door and step through.</p>
        <div className="doors">
          <BookshelfWall href="/catalog" title="The Catalog" blurb="Every book on the shelves, searchable.">
            <DoorInside slot="catalogDoorInside" sizes={DOOR_SIZES} />
          </BookshelfWall>
          <CastleDoor
            href="/librarian"
            title="The Librarian"
            blurb="The reader behind the shelves: writings, features, saved reading."
          >
            <DoorInside slot="castleInside" sizes={DOOR_SIZES} />
          </CastleDoor>
        </div>
      </section>

      {/* The Book Map: reached from here, the Librarian page and the
          footer, not the header. */}
      <section className="section" aria-labelledby="map-heading">
        <h2 id="map-heading" className="home-title">
          The Book Map
        </h2>
        <p className="home-line">
          Bookshops, libraries, raddiwalas and book clubs I know, with my notes on each.
          <br />
          <Link href="/map" className="read-link">
            Open the map &rarr;
          </Link>
        </p>
        {/* The painting is read here, on the server, so the browser isn't
            sent the whole paintings table for one entry. */}
        <HomeMap map={PAINTINGS.homeMap} pins={pins} />
      </section>

      {deskBooks.length > 0 && (
        <section className="section">
          <h2 id="desk-heading" className="home-title">
            {hasPicks ? 'On the librarian’s desk' : 'Recently shelved'}
          </h2>
          <p className="home-line">
            {hasPicks
              ? 'Books that stayed with me long after the last page, the ones I keep going back to.'
              : 'The newest books on the shelves.'}
            <br />
            <Link href="/catalog" className="read-link">
              See the full catalog &rarr;
            </Link>
          </p>
          <div className="catalog-strip">
            {deskBooks.map((book) => (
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
        </section>
      )}
    </>
  );
}
