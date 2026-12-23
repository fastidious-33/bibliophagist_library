import type { Metadata } from 'next';
import Link from 'next/link';
import Painting from '@/components/Painting';
import Breadcrumbs, { BROWSE } from '@/components/Breadcrumbs';
import { glance, storyGenres } from '@/lib/story';
import { getStoryData } from '@/lib/story-server';
import { storyView } from '@/lib/story-view';
import Story from './Story';

export const metadata: Metadata = {
  title: 'The Story of the Shelves',
  description:
    'The story of the library’s shelves: what they’re made of, how the genres compare, who wrote the books, when, and how long they run.',
};

// Built from the cached book list (tag `books`), which the Sanity webhook
// refreshes on publish; this is only the safety net.
export const revalidate = 86400;

// Chapter 1: the librarian's own story of the shelves. The genre count is
// the wheel's (storyGenres in lib/story.ts), so it keeps up with the
// catalog; the other chapters' lines are generated from the data
// (commentary() in lib/story.ts).
const INTRO_START =
  'My reading journey started when I was about ten. My mom read Enid Blyton to me at first; then I started on my own, with the Famous Five and the Hardy Boys, and I haven’t stopped since.';
const INTRO_END =
  'Relatives gave me vouchers for Crossword and Landmark, and every year my grandfather took me to the Strand Book Stall. Now it’s usually just me, scouring the city for raddiwalas and second-hand bookshops, and discovering the city and its community spots along the way.';

const number = (n: number) => n.toLocaleString('en-GB');
const plural = (n: number, word: string, many = `${word}s`) => `${number(n)} ${n === 1 ? word : many}`;

/**
 * The server draws the whole, unfiltered story and sends Story (a client
 * component) only what it draws from: the shelf-wide base, the whole
 * shelf's view and the book list's version, never the list itself. Any
 * other selection's view is fetched from /api/story/view under that
 * version, so this page stays cached whatever a visitor picks.
 */
export default async function StoryPage() {
  // Not caught on purpose: a failed load throws to app/story/error.tsx, so a
  // Sanity blip is never cached as an "empty" story for the revalidate window.
  const { version, books, base } = await getStoryData();

  const g = glance(books);
  const genres = storyGenres(books).length;
  // Dated on the server, when the page was built, so the browser doesn't
  // re-date it (and so it says when the numbers were counted).
  const tallied = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <section className="section section--flush">
      <Breadcrumbs trail={[BROWSE, { label: 'The Story of the Shelves' }]} />
      <div className="section-heading">
        <h1>The Story of the Shelves</h1>
      </div>

      <div className="genre-hero story-hero">
        <Painting slot="story" priority sizes="(max-width: 760px) 100vw, 420px" />
        <div>
          <p className="prose prose-lg">{INTRO_START}</p>
          <p className="prose">
            I started with Amar Chitra Katha comics and Tintin, then young adult, and now I&rsquo;ve read and own books
            across {genres > 0 ? plural(genres, 'genre') : 'many genres'}.
          </p>
          {/* On phones the opening stops after the second paragraph
              (.story-hero-more), so the painting doesn't push the story far down. */}
          <p className="prose story-hero-more">{INTRO_END}</p>
          {g.books > 0 && (
            <p className="prose story-hero-more">
              {plural(g.books, 'book')} by {plural(g.authors, 'author')}
              {g.oldest !== undefined &&
                g.newest !== undefined &&
                `, first published between ${g.oldest} and ${g.newest}`}
              . Pick a wing or a genre in the wheel below, and the rest of the story retells itself for it.
            </p>
          )}
        </div>
      </div>

      {/* A failed load throws to error.tsx, so an empty list here really is
          an empty library. */}
      {g.books === 0 ? (
        <p className="room-empty">No books are on the shelves yet.</p>
      ) : (
        <Story base={base} initialView={storyView(books, null, base)} version={version} tallied={tallied} />
      )}

      <div className="back-row">
        <Link href="/catalog" className="btn btn-secondary">
          &larr; Back to the catalog
        </Link>
      </div>
    </section>
  );
}
