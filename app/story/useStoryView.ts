'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { GenrePoints, StoryView } from '@/lib/story-view';

/**
 * /story's views and genre dots, fetched from the server (app/api/story)
 * and kept in memory for the visit, so going back to a selection is instant.
 *
 * Every address carries the version of the book list the page was built
 * with, so an answer never goes out of date: Vercel's edge and the browser
 * keep it, and after a publish the page asks for new addresses instead.
 * A request that's no longer wanted (the visitor clicked on) isn't
 * cancelled: its answer is kept here, ready if they come back to it.
 */

type Entry<T> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error' };

/** What's been fetched (by version and name), and who to tell when it changes. */
function createStore<T>(address: (version: string, name: string) => string, read: (body: unknown) => T) {
  let entries: ReadonlyMap<string, Entry<T>> = new Map();
  const listeners = new Set<() => void>();
  // A new map on each change, so React sees the change (useSyncExternalStore).
  const set = (id: string, entry: Entry<T>) => {
    entries = new Map(entries).set(id, entry);
    listeners.forEach((l) => l());
  };
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => entries,
    /** Fetch it, unless it's here or on its way (a failed one is tried again). */
    load(version: string, name: string) {
      const id = `${version}|${name}`;
      const had = entries.get(id);
      if (had && had.status !== 'error') return;
      set(id, { status: 'loading' });
      fetch(address(version, name))
        .then(async (res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          set(id, { status: 'ready', value: read(await res.json()) });
        })
        .catch(() => set(id, { status: 'error' }));
    },
  };
}

const NOTHING: ReadonlyMap<string, never> = new Map<string, never>();

const views = createStore<StoryView>(
  (version, key) => `/api/story/view?${new URLSearchParams({ s: key, v: version })}`,
  (body) => (body as { view: StoryView }).view,
);

const dots = createStore<GenrePoints>(
  (version, genre) => `/api/story/genre-books?${new URLSearchParams({ g: genre, v: version })}`,
  (body) => {
    const { points, left } = body as GenrePoints;
    return { points, left };
  },
);

/** How long a view may take before the page says it's loading. */
const SLOW_MS = 150;

/**
 * The view for a selection (its key), fetched when it isn't here yet. Until
 * it arrives the last view stays on screen, so nothing goes blank; `slow`
 * turns on if that takes longer than a moment. `initial` is the view the
 * page arrived with (the whole shelf), never fetched again.
 */
export function useStoryView(version: string, key: string, initial: StoryView) {
  const entries = useSyncExternalStore(views.subscribe, views.snapshot, () => NOTHING);
  const entry = key === initial.key ? undefined : entries.get(`${version}|${key}`);
  const ready = key === initial.key ? initial : entry?.status === 'ready' ? entry.value : undefined;
  const failed = entry?.status === 'error';

  // The last view shown, kept while the next one loads (updated as it
  // renders, React's way of remembering something from the last render).
  const [last, setLast] = useState(initial);
  if (ready && ready !== last) setLast(ready);

  useEffect(() => {
    if (!ready) views.load(version, key);
  }, [version, key, ready]);

  // Which selection has been loading for longer than SLOW_MS.
  const [slowKey, setSlowKey] = useState<string | null>(null);
  useEffect(() => {
    if (ready || failed) return;
    const timer = window.setTimeout(() => setSlowKey(key), SLOW_MS);
    return () => window.clearTimeout(timer);
  }, [key, ready, failed]);

  const retry = useCallback(() => views.load(version, key), [version, key]);
  /** Start fetching a selection the visitor is about to pick (pointing at it, or touching it). */
  const prefetch = useCallback(
    (next: string) => {
      if (next !== initial.key) views.load(version, next);
    },
    [version, initial.key],
  );

  return {
    view: ready ?? last,
    /** The view shown is the one asked for. */
    current: Boolean(ready),
    slow: !ready && !failed && slowKey === key,
    failed,
    retry,
    prefetch,
  };
}

/**
 * A genre's books as dots, for the bubble chart: `get` says what's here
 * (it changes whenever something arrives, so a chart given it redraws),
 * `want` fetches one, or tries a failed one again.
 */
export function useGenrePoints(version: string) {
  const entries = useSyncExternalStore(dots.subscribe, dots.snapshot, () => NOTHING);
  const get = useCallback(
    (genre: string): { data?: GenrePoints; failed: boolean } => {
      const entry = entries.get(`${version}|${genre}`);
      return { data: entry?.status === 'ready' ? entry.value : undefined, failed: entry?.status === 'error' };
    },
    [entries, version],
  );
  const want = useCallback((genre: string) => dots.load(version, genre), [version]);
  return { get, want };
}
