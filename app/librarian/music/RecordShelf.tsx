'use client';

import Image from '@/components/SiteImage';
import type { Entry, EntryGroup } from '@/lib/sanity/content';
import { musicLink } from '@/lib/music-links';
import { coverFor } from '@/lib/music-covers';
import RecordLabel from './RecordLabel';
import { useMusicRoom } from './MusicRoom';

/**
 * The Music room's playlists as records displayed face-out on picture
 * ledges, a ledge per Studio subheading with its name on a label in a
 * holder on the ledge's lip; and the ringtone, a single beside the painting
 * (RecordSingle). Each record is in its sleeve with cover art (a
 * public-domain painting, lib/music-covers.ts; or a designed cover in the
 * shelf's colour), its name on a printed strip. Hovering or focusing a
 * record slides the record a little way out of its sleeve; clicking slides
 * it all the way out, then opens it playing (MusicRoom, RecordPlayer). Each
 * record is a real link to the playlist, so a new-tab click, or no
 * JavaScript, still opens it. Colours follow the shelf: oxblood, blue,
 * green, black, then round again. Styles: globals.css, "Music room".
 */

export const LABELS = ['oxblood', 'blue', 'green', 'black'] as const;

function RecordItem({ group, entry, colour, rimId }: { group: string; entry: Entry; colour: string; rimId: string }) {
  const { pulled, open } = useMusicRoom();
  const cover = coverFor(entry);
  const source = entry.source ?? musicLink(entry.url)?.service;
  return (
    <li className={`record${pulled === entry.url ? ' is-pulled' : ''}`}>
      <a
        href={entry.url}
        target="_blank"
        rel="noopener noreferrer"
        className="record-link"
        aria-haspopup="dialog"
        onClick={(e) => open(e, group, entry, colour)}
      >
        <span className="record-disc record-vinyl" aria-hidden="true">
          <RecordLabel rimId={rimId} rim={group} source={source} />
        </span>
        {cover ? (
          <span className="record-cover">
            <Image
              src={cover.src}
              width={700}
              height={700}
              alt=""
              sizes="(max-width: 760px) 45vw, 12rem"
              className="record-cover-art"
            />
            <span className="record-cover-title">{entry.title}</span>
          </span>
        ) : (
          <span className="record-cover record-cover--plain">
            <span className="record-cover-name">{entry.title}</span>
          </span>
        )}
      </a>
    </li>
  );
}

export default function RecordShelf({ groups }: { groups: EntryGroup[] }) {
  return (
    <>
      {groups.map((group, gi) => {
        const colour = LABELS[gi % LABELS.length];
        return (
          <section key={group.heading} id={group.id} className={`subsection record-case crate--${colour}`}>
            <h2 className="record-shelf-label">{group.heading}</h2>
            <div className="record-ledge">
              <ul className="record-ledge-row">
                {group.entries.map((entry, ei) => (
                  <RecordItem
                    key={entry.url}
                    group={group.heading}
                    entry={entry}
                    colour={colour}
                    rimId={`record-rim-${gi}-${ei}`}
                  />
                ))}
              </ul>
              <span className="record-ledge-lip" aria-hidden="true" />
            </div>
          </section>
        );
      })}
    </>
  );
}

/**
 * One record on its own, smaller (a 7-inch single), with a line under it:
 * the ringtone, beside the painting at the top of the page.
 */
export function RecordSingle({ group, colour, note }: { group: EntryGroup; colour: string; note?: string }) {
  const entry = group.entries[0];
  if (!entry) return null;
  return (
    <div id={group.id} className={`record-single crate--${colour}`}>
      <p className="record-single-heading">{group.heading}</p>
      <ul className="record-single-row">
        <RecordItem group={group.heading} entry={entry} colour={colour} rimId="record-rim-single" />
      </ul>
      {note && <p className="record-single-note">{note}</p>}
    </div>
  );
}
