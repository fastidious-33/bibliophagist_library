'use client';

/**
 * "Someone just signed in here" between this site's open tabs (PLAN.md Q3).
 * An email sign-in link opens in a new tab; the header there announces the
 * sign-in, and the tab still showing "Check your email" hears it and moves
 * on at once. Browsers without BroadcastChannel simply don't hear it; the
 * waiting tab also checks on focus and every few seconds.
 */

const CHANNEL = 'library-signin';

/** Tell the site's other open tabs that this browser is now signed in. */
export function announceSignedIn(): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage('signed-in');
  channel.close();
}

/** Call `onSignedIn` when another tab announces a sign-in. Returns a stop function. */
export function listenForSignIn(onSignedIn: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event) => {
    if (event.data === 'signed-in') onSignedIn();
  };
  return () => channel.close();
}
