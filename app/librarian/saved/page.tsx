import type { Metadata } from 'next';
import RoomPage, { groupIndex } from '@/components/RoomPage';
import { filledGroups, getRoom } from '@/lib/sanity/content';
import LetterRack from './LetterRack';
import BookmarkDrawer from './BookmarkDrawer';

export const metadata: Metadata = {
  title: 'Saved reading',
  description: 'Newsletters and bookmarked articles the librarian recommends.',
};

// Content from Sanity; the webhook refreshes it on publish.
export const revalidate = 3600;

export default async function SavedPage() {
  const [saved, bookmarks] = await Promise.all([getRoom('saved'), getRoom('bookmarks')]);
  const newsletters = filledGroups(saved);
  const topics = bookmarks?.groups ?? [];
  // The newsletter racks, then the bookmarks as one entry.
  const index = [...groupIndex(newsletters), { id: 'bookmarks', label: bookmarks?.title ?? 'Bookmarked articles' }];

  return (
    <RoomPage title="Saved reading" slot="librarianSaved" intro={saved?.intro ?? []} index={index}>
      {/* The newsletters: inland letter cards in letter racks, the P.S. on a postcard. */}
      {newsletters.length > 0 ? (
        <LetterRack groups={newsletters} note={saved?.note} />
      ) : (
        <>
          <p className="room-empty">Newsletters to come.</p>
          {saved?.note && <p className="room-note">{saved.note}</p>}
        </>
      )}

      {/* The bookmarks: an open card drawer, a divider per topic. */}
      <section id="bookmarks" className="subsection" aria-labelledby="bookmarks-heading">
        <h2 id="bookmarks-heading" className="subhead">
          {bookmarks?.title ?? 'Bookmarked articles'}
        </h2>
        {bookmarks?.intro.map((para) => (
          <p key={para} className="prose">
            {para}
          </p>
        ))}
        {topics.length > 0 ? <BookmarkDrawer topics={topics} /> : <p className="room-empty">Bookmarks to come.</p>}
      </section>
    </RoomPage>
  );
}
