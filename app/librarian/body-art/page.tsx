import type { Metadata } from 'next';
import Image from '@/components/SiteImage';
import RoomPage from '@/components/RoomPage';
import SaxIcon from '@/components/SaxIcon';
import {
  BODY_ART_INTRO,
  BODY_ART_PS,
  DREAM_INKS,
  DREAM_INKS_INTRO,
  FIRST_TATTOO,
  JAZZ_PLAYLIST_MATCH,
  SECOND_TATTOO,
  type Ink,
} from '@/lib/librarian';
import { getRoom } from '@/lib/sanity/content';
import { musicLink } from '@/lib/music-links';

export const metadata: Metadata = {
  title: 'Body art',
  description: 'The librarian’s tattoos, and the ones still to come. Most of them are about books.',
};

// The jazz playlist link comes from the Music room in Sanity; the webhook
// refreshes it on publish.
export const revalidate = 3600;

function InkPhoto({ ink }: { ink: Ink }) {
  return (
    <figure className="ink-photo">
      <Image
        src={ink.src}
        width={ink.width}
        height={ink.height}
        alt={ink.alt}
        sizes="(max-width: 760px) 100vw, 420px"
      />
    </figure>
  );
}

/** Who inked it and when, above its story. */
function InkFacts({ artist, done }: { artist: { name: string; handle: string; url: string }; done: string }) {
  return (
    <dl className="ink-facts">
      <div>
        <dt>Tattoo artist</dt>
        <dd>
          <a href={artist.url} target="_blank" rel="noopener noreferrer">
            {artist.name} ({artist.handle})
          </a>
        </dd>
      </div>
      <div>
        <dt>Done</dt>
        <dd>{done}</dd>
      </div>
    </dl>
  );
}

export default async function BodyArtPage() {
  const music = await getRoom('music');
  const jazz = music?.groups.flatMap((g) => g.entries).find((e) => JAZZ_PLAYLIST_MATCH.test(e.title));
  // Named after wherever the playlist lives (Apple Music, for now).
  const jazzService = jazz ? musicLink(jazz.url)?.service : undefined;

  return (
    <RoomPage
      title="Body art"
      slot="librarianBodyArt"
      intro={BODY_ART_INTRO}
      index={[
        { id: 'first-tattoo-heading', label: 'My first tattoo' },
        { id: 'second-tattoo-heading', label: 'The second one' },
        { id: 'dream-inks-heading', label: 'Potential projects' },
      ]}
    >
      <section className="subsection" aria-labelledby="first-tattoo-heading">
        <h2 id="first-tattoo-heading" className="subhead">
          My first tattoo
        </h2>
        <div className="ink-row">
          <InkPhoto ink={FIRST_TATTOO.image} />
          <div>
            <InkFacts artist={FIRST_TATTOO.artist} done={FIRST_TATTOO.done} />
            {FIRST_TATTOO.text.map((para) => (
              <p key={para} className="prose">
                {para}
              </p>
            ))}
            <p className="prose">
              I really recommend my tattoo artist,{' '}
              <a href={FIRST_TATTOO.artist.url} target="_blank" rel="noopener noreferrer">
                {FIRST_TATTOO.artist.name} ({FIRST_TATTOO.artist.handle})
              </a>
              . {FIRST_TATTOO.artistNote}
            </p>
          </div>
        </div>
      </section>

      <section className="subsection" aria-labelledby="second-tattoo-heading">
        <h2 id="second-tattoo-heading" className="subhead">
          The second one
        </h2>
        <div className="ink-row">
          <InkPhoto ink={SECOND_TATTOO.image} />
          <div>
            <InkFacts artist={SECOND_TATTOO.artist} done={SECOND_TATTOO.done} />
            {SECOND_TATTOO.text.map((para) => (
              <p key={para} className="prose">
                {para}
              </p>
            ))}
            <p className="prose">
              {jazz ? (
                <a href={jazz.url} target="_blank" rel="noopener noreferrer" className="ink-playlist">
                  <SaxIcon className="ink-playlist-icon" />
                  My jazz playlist{jazzService ? ` on ${jazzService}` : ''}
                </a>
              ) : (
                <a href="/librarian/music" className="ink-playlist">
                  <SaxIcon className="ink-playlist-icon" />
                  My playlists, in the Music room
                </a>
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="subsection" aria-labelledby="dream-inks-heading">
        <h2 id="dream-inks-heading" className="subhead">
          Potential projects
        </h2>
        <p className="prose">{DREAM_INKS_INTRO}</p>
        <ul className="dream-inks">
          {DREAM_INKS.map((idea) => (
            <li key={idea}>{idea}</li>
          ))}
        </ul>
      </section>

      <p className="room-note">{BODY_ART_PS}</p>
    </RoomPage>
  );
}
