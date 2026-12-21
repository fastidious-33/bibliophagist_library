import type { Metadata } from 'next';
import RoomPage, { groupIndex } from '@/components/RoomPage';
import { filledGroups, getRoom, type EntryGroup } from '@/lib/sanity/content';
import { RINGTONE } from '@/lib/librarian';
import { songPreviews, type Preview } from '@/lib/music-links';
import MusicRoom from './MusicRoom';
import RecordShelf, { LABELS, RecordSingle } from './RecordShelf';

export const metadata: Metadata = {
  title: 'Music',
  description: 'The librarian’s playlists on Apple Music, as records you can play.',
};

// Content from Sanity; the webhook refreshes it on publish.
export const revalidate = 3600;

// No player loads with the page: Apple Music's loads only inside a record's
// pop-up, once a visitor opens it (RecordPlayer.tsx). Spotify records link out.
export default async function MusicPage() {
  const room = await getRoom('music');
  const groups = filledGroups(room);
  // The ringtone: a single beside the painting.
  const single: EntryGroup = {
    id: 'my-ringtone',
    heading: 'My ringtone',
    entries: [{ title: RINGTONE.title, url: RINGTONE.url, source: 'Apple Music', songs: [RINGTONE.url] }],
  };
  // Each record's preview songs (Studio's "Preview songs"), as playable
  // 30-second previews, keyed by the record's link.
  const entries = [...groups, single].flatMap((g) => g.entries);
  const found = await songPreviews(entries.flatMap((e) => e.songs ?? []));
  const previews: Record<string, Preview[]> = Object.fromEntries(
    entries.map((e) => [e.url, (e.songs ?? []).flatMap((s) => (found[s] ? [found[s]] : []))]),
  );

  return (
    <MusicRoom previews={previews}>
      <RoomPage
        title="Music"
        slot="librarianMusic"
        intro={room?.intro ?? []}
        index={groupIndex(groups)}
        aside={<RecordSingle group={single} colour={LABELS[3]} note={RINGTONE.note} />}
      >
        {groups.length > 0 ? <RecordShelf groups={groups} /> : <p className="room-empty">Playlists coming soon.</p>}
      </RoomPage>
    </MusicRoom>
  );
}
