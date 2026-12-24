'use client';

import { createContext, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import type { Entry } from '@/lib/sanity/content';
import type { Preview } from '@/lib/music-links';
import RecordPlayer, { type Playing, type Sound } from './RecordPlayer';

/**
 * The Music room's one record player, shared by every record on the page:
 * the shelves (RecordShelf) and the ringtone single beside the painting
 * (RecordSingle). Holds the pop-up, the preview song's audio and the record
 * sliding out of its sleeve.
 *
 * A record with preview songs (Studio) starts one, picked at random, as it
 * opens. It's started inside the click itself, which is what lets browsers
 * allow the sound; if one still refuses, the pop-up offers Start. The
 * record slides out of its sleeve first (PULL_MS), then the pop-up opens.
 * Closing the pop-up stops the song.
 */

/** How long the record takes to slide out of its sleeve before the pop-up opens (globals.css matches). */
const PULL_MS = 450;

/** A random item; used in the click, never while rendering. */
function pickOne<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

type Room = {
  /** The record sliding out of its sleeve, by link. */
  pulled: string | null;
  open: (e: MouseEvent<HTMLAnchorElement>, group: string, entry: Entry, colour: string) => void;
};

const RoomContext = createContext<Room | null>(null);

export function useMusicRoom(): Room {
  const room = useContext(RoomContext);
  if (!room) throw new Error('useMusicRoom: outside <MusicRoom>');
  return room;
}

export default function MusicRoom({
  previews,
  children,
}: {
  /** Each record's playable previews, keyed by its link. */
  previews: Record<string, Preview[]>;
  children: ReactNode;
}) {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [sound, setSound] = useState<Sound | null>(null);
  const [pulled, setPulled] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const pullTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pullTimer.current), []);

  // Keep the shown state in step with the audio itself.
  useEffect(() => {
    const a = (audio.current ??= new Audio());
    const on = () => setSound((s) => s && { ...s, state: 'playing' });
    const off = () => setSound((s) => s && { ...s, state: 'paused' });
    a.addEventListener('playing', on);
    a.addEventListener('pause', off);
    a.addEventListener('ended', off);
    return () => {
      a.pause();
      a.removeEventListener('playing', on);
      a.removeEventListener('pause', off);
      a.removeEventListener('ended', off);
    };
  }, []);

  const start = (preview: Preview) => {
    const a = (audio.current ??= new Audio());
    a.src = preview.audio;
    setSound({ preview, state: 'starting' });
    a.play().catch(() => setSound({ preview, state: 'blocked' }));
  };

  const toggle = () => {
    const a = audio.current;
    if (!a || !sound) return;
    // Ask the audio itself: it may still be starting while the button already says Stop.
    if (!a.paused) a.pause();
    else a.play().catch(() => setSound({ ...sound, state: 'blocked' }));
  };

  // Stopped from the pop-up when Apple's player is used, so the two never play at once.
  const stop = () => audio.current?.pause();

  const open: Room['open'] = (e, group, entry, colour) => {
    // A new-tab or new-window click goes to the playlist as usual.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    opener.current = e.currentTarget;
    // The song starts now, inside the click (so browsers allow it), as the
    // record slides out; the pop-up follows once it's out.
    const choices = previews[entry.url] ?? [];
    if (choices.length > 0) start(pickOne(choices));
    else setSound(null);
    setPulled(entry.url);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    clearTimeout(pullTimer.current);
    pullTimer.current = setTimeout(() => setPlaying({ group, entry, colour }), still ? 0 : PULL_MS);
  };

  const close = () => {
    audio.current?.pause();
    clearTimeout(pullTimer.current);
    setSound(null);
    setPlaying(null);
    setPulled(null);
    opener.current?.focus({ preventScroll: true });
  };

  return (
    <RoomContext.Provider value={{ pulled, open }}>
      {children}
      <RecordPlayer playing={playing} sound={sound} onToggle={toggle} onStop={stop} onClose={close} />
    </RoomContext.Provider>
  );
}
