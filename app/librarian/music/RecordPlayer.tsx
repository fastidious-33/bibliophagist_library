'use client';

import { useEffect, useRef, useState } from 'react';
import type { Entry } from '@/lib/sanity/content';
import { PLAYABLE, musicLink, type Preview } from '@/lib/music-links';
import RecordLabel from './RecordLabel';
import { coverFor } from '@/lib/music-covers';
import Gramophone from './Gramophone';

/**
 * The record playing: a pop-up (native <dialog>) with the record on a
 * gramophone (Gramophone.tsx). The preview song (MusicRoom) is paused and
 * resumed by the gramophone's crank, its tag saying Start or Stop: stopped,
 * the record stands still and the horn goes quiet. Beside it, like liner
 * notes: the shelf, the playlist's name, date and comment, and the song
 * playing. The service's full player (the PLAYABLE services,
 * lib/music-links.ts) is folded away under "Hear the whole playlist" and
 * loads only when that's opened. Closes with ✕, Escape or a click outside;
 * focus goes back to the record it was opened from. Only the label turns:
 * the grooves look the same at any angle, and the light on the record stays
 * put, as a lamp's would. Styles: globals.css, "Music room".
 */

export type Playing = { group: string; entry: Entry; colour: string };

/** The preview song playing as the record opens (RecordShelf). */
export type Sound = { preview: Preview; state: 'starting' | 'playing' | 'paused' | 'blocked' };

function monthYear(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function RecordPlayer({
  playing,
  sound,
  onToggle,
  onClose,
}: {
  playing: Playing | null;
  sound: Sound | null;
  onToggle: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Apple's full player, folded away until asked for; shut again for each record.
  const [fullFor, setFullFor] = useState<string | null>(null);
  // Apple's player takes a couple of seconds to appear: say so until it has.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (playing) {
      if (!dialog.open) dialog.showModal();
      headingRef.current?.focus({ preventScroll: true });
    } else if (dialog.open) {
      dialog.close();
    }
  }, [playing]);

  const link = playing ? musicLink(playing.entry.url) : null;
  const source = playing ? (playing.entry.source ?? link?.service) : undefined;
  const embed = link && link.embed && PLAYABLE.includes(link.service) ? link.embed : null;
  const going = sound?.state === 'playing' || sound?.state === 'starting';
  const startLabel = sound ? (going ? 'Stop' : 'Start') : null;

  return (
    <dialog
      ref={dialogRef}
      className="record-player"
      aria-labelledby="record-player-name"
      // Escape closes the dialog itself; tell the shelf.
      onClose={() => playing && onClose()}
      // A click on the backdrop lands on the dialog element itself.
      onClick={(e) => e.target === e.currentTarget && dialogRef.current?.close()}
    >
      {playing && (
        <div
          className={`record-player-card crate--${playing.colour}${sound && sound.state !== 'playing' ? ' is-quiet' : ''}`}
        >
          <button
            type="button"
            className="record-player-close"
            aria-label="Close"
            onClick={() => dialogRef.current?.close()}
          >
            &#x2715;
          </button>

          <Gramophone
            record={
              <span className="record-disc record-disc--playing">
                <RecordLabel
                  rimId="record-rim-playing"
                  rim={playing.group}
                  source={source}
                  name={playing.entry.title}
                />
              </span>
            }
            cover={coverFor(playing.entry)?.src ?? null}
            playing={sound?.state === 'playing'}
            startLabel={startLabel}
            onToggle={onToggle}
          />

          <div className="record-player-text">
            <p className="record-player-crate">{playing.group}</p>
            <h2 id="record-player-name" ref={headingRef} tabIndex={-1} className="record-player-name">
              {playing.entry.title}
            </h2>
            {playing.entry.date && (
              <p className="record-player-date">
                <time dateTime={playing.entry.date}>{monthYear(playing.entry.date)}</time>
              </p>
            )}
            {playing.entry.blurb && <p className="record-player-blurb">{playing.entry.blurb}</p>}
            {sound && (
              <p className="record-player-now" aria-live="polite">
                <span className="record-player-now-label">
                  {sound.state === 'playing'
                    ? 'Playing'
                    : sound.state === 'paused'
                      ? 'Stopped'
                      : sound.state === 'blocked'
                        ? 'Press Start'
                        : 'Preview'}
                </span>{' '}
                {sound.preview.title}
                {sound.preview.artist && <> &mdash; {sound.preview.artist}</>}
                <span className="record-player-now-note"> (30-second preview)</span>
              </p>
            )}
            {embed && link && (
              <details
                className="record-player-more"
                open={fullFor === playing.entry.url}
                onToggle={(e) => setFullFor(e.currentTarget.open ? playing.entry.url : null)}
              >
                <summary>
                  {link.kind === 'song' ? 'Hear it on' : 'Hear the whole playlist on'} {link.service}
                </summary>
                {fullFor === playing.entry.url && loadedFor !== playing.entry.url && (
                  <p className="record-player-wait" role="status">
                    {link.service}&rsquo;s player takes a couple of seconds to appear&hellip;
                  </p>
                )}
                {fullFor === playing.entry.url && (
                  <iframe
                    onLoad={() => setLoadedFor(playing.entry.url)}
                    src={embed}
                    title={`${link.service} player: ${playing.entry.title}`}
                    className={`record-player-embed record-player-embed--${link.kind}`}
                    allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                    sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
                  />
                )}
              </details>
            )}
            <p className="record-player-open">
              <a href={playing.entry.url} target="_blank" rel="noopener noreferrer">
                {link ? `Open in ${link.service}` : 'Open the playlist'} &#x2197;
              </a>
            </p>
          </div>
        </div>
      )}
    </dialog>
  );
}
