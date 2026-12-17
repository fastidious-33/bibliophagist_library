'use client';

import { useEffect, useState, type RefObject } from 'react';
import type { ClockQuote, HourQuotes } from './types';

/*
 * The clock's timing (PLAN.md, "The literary clock"): nothing is fetched
 * until the clock is near the screen; then one file per hour, kept for the
 * visit. The quote changes when the minute does, using the real clock
 * (never counting on a timer to land on second :00); hidden tabs do
 * nothing, and a tab that comes back catches up at once. Local time.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** One request per hour for the whole visit, shared by every clock on the
 *  page. A failed one isn't kept, so the next minute tries again. */
const hours = new Map<string, Promise<HourQuotes | null>>();

function loadHour(base: string, hour: string): Promise<HourQuotes | null> {
  const key = `${base}/${hour}`;
  let request = hours.get(key);
  if (!request) {
    // Give up after 10 s, so a stalled request can't freeze the clock;
    // the next minute tries again.
    request = fetch(key, { signal: AbortSignal.timeout(10_000) })
      .then((res) => (res.ok ? (res.json() as Promise<HourQuotes>) : null))
      .catch(() => null);
    hours.set(key, request);
    void request.then((data) => {
      if (!data) hours.delete(key);
    });
  }
  return request;
}

const SEED_KEY = 'literary-clock-seed';
let visitSeed: number | null = null;

/** Random per visit, kept while the visitor clicks around (sessionStorage),
 *  so a page change doesn't swap the minute's quote. */
function seed(): number {
  if (visitSeed !== null) return visitSeed;
  try {
    const kept = Number(sessionStorage.getItem(SEED_KEY));
    if (kept) return (visitSeed = kept);
    visitSeed = 1 + Math.floor(Math.random() * 2 ** 30);
    sessionStorage.setItem(SEED_KEY, String(visitSeed));
  } catch {
    visitSeed = 1 + Math.floor(Math.random() * 2 ** 30);
  }
  return visitSeed;
}

/** FNV-1a: a small, even hash for picking from a minute's quotes. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * The quote for a minute: one of that minute's, else the nearest earlier
 * minute's in the hour, else the last one before the hour. Quotes the
 * librarian added come first: if the minute has any, it's one of those.
 * The same seed and minute always give the same quote.
 */
export function pickQuote(data: HourQuotes, time: string, seedValue: number): ClockQuote | null {
  let list = data.quotes.filter((q) => q.time === time);
  if (list.length === 0) {
    const earlier = data.quotes.filter((q) => q.time < time);
    const nearest = earlier.at(-1)?.time;
    list = nearest ? earlier.filter((q) => q.time === nearest) : data.before;
  }
  if (list.length === 0) return null;
  const mine = list.filter((q) => q.mine);
  if (mine.length) list = mine;
  return list[hash(`${seedValue}|${time}`) % list.length];
}

/** The quote for now, once `ref` is near the screen; null until then. */
export function useLiteraryClock(ref: RefObject<HTMLElement | null>, base = '/api/quotes'): ClockQuote | null {
  return useLiteraryClockHour(ref, base).quote;
}

/** The quote for now and the whole hour it comes from (for a clock that
 *  shows more than one line); all null until `ref` is near the screen.
 *  `withNext`: also the next hour's quotes, for a clock that shows what's
 *  coming (one more small file an hour). */
export function useLiteraryClockHour(
  ref: RefObject<HTMLElement | null>,
  base = '/api/quotes',
  { withNext = false }: { withNext?: boolean } = {},
): { quote: ClockQuote | null; hour: HourQuotes | null; next: HourQuotes | null } {
  const [quote, setQuote] = useState<ClockQuote | null>(null);
  const [hourData, setHourData] = useState<HourQuotes | null>(null);
  const [nextData, setNextData] = useState<HourQuotes | null>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  useEffect(() => {
    if (!near) return;
    let timer: number | undefined;
    let stopped = false;
    const seedValue = seed();

    const tick = async () => {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const now = new Date();
      const hour = pad(now.getHours());
      const data = await loadHour(base, hour);
      if (stopped) return;
      if (data) {
        setHourData(data);
        setQuote(pickQuote(data, `${hour}:${pad(now.getMinutes())}`, seedValue));
      }
      // The next hour's file: a little early, or now if it's wanted.
      const nextHour = pad((now.getHours() + 1) % 24);
      if (withNext) {
        void loadHour(base, nextHour).then((next) => {
          if (!stopped && next) setNextData(next);
        });
      } else if (now.getMinutes() >= 58) void loadHour(base, nextHour);
      // Just after the next minute starts, by the real clock.
      timer = window.setTimeout(tick, 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50);
    };

    const onVisibility = () => {
      if (document.hidden) window.clearTimeout(timer);
      else void tick();
    };

    void tick();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [near, base, withNext]);

  return { quote, hour: hourData, next: nextData };
}
