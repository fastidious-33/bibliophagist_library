import type { Metadata } from 'next';
import PaintedCard from '@/components/PaintedCard';
import PageIndex from '@/components/PageIndex';
import { BOOK_MAP_LINK, BROWSE_LINKS } from '@/lib/browse';

/** The Browse cards, then The Book Map last (3 + 3). */
const CARDS = [...BROWSE_LINKS, BOOK_MAP_LINK];

export const metadata: Metadata = {
  title: 'Browse',
  description:
    'The story of the shelves, the catalog, how to borrow, the librarian’s picks, the genres, and The Book Map.',
};

export default function BrowsePage() {
  return (
    <section className="section section--flush">
      <div className="section-heading">
        <h1>Browse</h1>
      </div>
      <p className="prose prose-lg">Every way into the library, starting with how to take a book home.</p>

      {/* Phones only: the pages under Browse, straight from the same list as
          the cards below, less a leading "The" ("Story of the Shelves",
          "Book Map") to keep it narrow. */}
      <PageIndex phoneOnly items={CARDS.map((link) => ({ href: link.href, label: link.title.replace(/^The /, '') }))} />

      <ul className="rooms">
        {CARDS.map((link) => (
          <li key={link.href}>
            <PaintedCard href={link.href} title={link.title} blurb={link.blurb} slot={link.slot} />
          </li>
        ))}
      </ul>
    </section>
  );
}
