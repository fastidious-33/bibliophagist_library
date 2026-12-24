'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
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
 * loads only when that's opened. The two take turns: a click inside Apple's
 * player stops the preview, and Start folds Apple's player away (the only
 * way to silence it from outside). Closes with ✕, Escape, a click outside
 * or a double-tap on the card (phones leave little room outside); focus
 * goes back to the record it was opened from. Only the label turns:
 * the grooves look the same at any angle, and the light on the record stays
 * put, as a lamp's would. Styles: globals.css, "Music room".
 */

export type Playing = { group: string; entry: Entry; colour: string };

/** The preview song playing as the record opens (RecordShelf). */
export type Sound = { preview: Preview; state: 'starting' | 'playing' | 'paused' | 'blocked' };

/**
 * Apple's player draws itself a few seconds after its frame loads, and the
 * site can't see when: the waiting line stays this long after the load.
 */
const DRAW_MS = 5000;

/** Two taps this close together close the pop-up. */
const DOUBLE_TAP_MS = 350;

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
  onStop,
  onClose,
}: {
  playing: Playing | null;
  sound: Sound | null;
  onToggle: () => void;
  /** Stops the preview (Apple's player is being used). */
  onStop: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const embedRef = useRef<HTMLIFrameElement>(null);
  // Apple's full player, folded away until asked for; shut again for each record.
  const [fullFor, setFullFor] = useState<string | null>(null);
  // Apple's player takes a few seconds to appear: say so until it has (DRAW_MS).
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const drawTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastTap = useRef(0);
  useEffect(() => () => clearTimeout(drawTimer.current), []);

  const fold = (url: string | null) => {
    clearTimeout(drawTimer.current);
    setReadyFor(null);
    setFullFor(url);
  };

  // A click inside Apple's player moves focus into its frame, which blurs
  // this window; the click itself can't be seen. Stop the preview then.
  // Scrolling it doesn't move focus.
  useEffect(() => {
    if (!fullFor) return;
    let check: ReturnType<typeof setTimeout>;
    const onBlur = () => {
      check = setTimeout(() => {
        if (embedRef.current && document.activeElement === embedRef.current) onStop();
      }, 0);
    };
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
      clearTimeout(check);
    };
  }, [fullFor, onStop]);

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

  // Start folds Apple's player away, which silences it.
  const toggle = () => {
    if (!going && fullFor) fold(null);
    onToggle();
  };

  // A double-tap on the card closes it, except on its controls and Apple's player.
  const onCardClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('button, a, .record-player-more')) return;
    const now = e.timeStamp;
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      window.getSelection()?.removeAllRanges();
      dialogRef.current?.close();
    } else {
      lastTap.current = now;
    }
  };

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
          onClick={onCardClick}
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
            onToggle={toggle}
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
                onToggle={(e) => {
                  const url = e.currentTarget.open ? playing.entry.url : null;
                  if (url !== fullFor) fold(url);
                }}
              >
                <summary>
                  {link.kind === 'song' ? 'Hear it on' : 'Hear the whole playlist on'} {link.service}
                </summary>
                {fullFor === playing.entry.url && readyFor !== playing.entry.url && (
                  <p className="record-player-wait" role="status">
                    {link.service}&rsquo;s player takes a couple of seconds to appear&hellip;
                  </p>
                )}
                {fullFor === playing.entry.url && (
                  <iframe
                    ref={embedRef}
                    onLoad={() => {
                      const url = playing.entry.url;
                      clearTimeout(drawTimer.current);
                      drawTimer.current = setTimeout(() => setReadyFor(url), DRAW_MS);
                    }}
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
