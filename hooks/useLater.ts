'use client';

import { useCallback, useEffect, useRef } from 'react';

/**
 * A setTimeout that's cancelled when the component goes, so nothing runs
 * on a page you've already left (the inbox moving on to its next item,
 * "Copied" turning back). Returns `later(fn, ms)`.
 */
export function useLater(): (fn: () => void, ms: number) => void {
  const timers = useRef(new Set<number>());

  useEffect(() => {
    const live = timers.current;
    return () => {
      for (const id of live) window.clearTimeout(id);
      live.clear();
    };
  }, []);

  return useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }, []);
}
