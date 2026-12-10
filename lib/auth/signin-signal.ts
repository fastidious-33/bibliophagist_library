'use client';

/**
 * "Someone just signed in here" between this site's open tabs (PLAN.md Q3).
 * An email sign-in link opens in a new tab; the header there announces the
 * sign-in, and the tab still showing "Check your email" hears it and moves
 * on at once. Browsers without BroadcastChannel simply don't hear it; the
 * waiting tab also checks on focus and every few seconds.
 *
 * The waiting tab also answers "taking over", so the link's tab knows its
 * job is done and can offer to be closed (app/account/EmailLinkTab.tsx).
 */

const CHANNEL = 'library-signin';
const SIGNED_IN = 'signed-in';
const TAKING_OVER = 'taking-over';

function post(message: string): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(message);
  channel.close();
}

function listen(message: string, callback: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event) => {
    if (event.data === message) callback();
  };
  return () => channel.close();
}

/** Tell the site's other open tabs that this browser is now signed in. */
export function announceSignedIn(): void {
  post(SIGNED_IN);
}

/** Call `onSignedIn` when another tab announces a sign-in. Returns a stop function. */
export function listenForSignIn(onSignedIn: () => void): () => void {
  return listen(SIGNED_IN, onSignedIn);
}

/** From the tab that was waiting on "Check your email": it's moving on to the account. */
export function answerTakingOver(): void {
  post(TAKING_OVER);
}

/** Call `onTakeOver` when a waiting tab answers that it's moving on. Returns a stop function. */
export function listenForTakeOver(onTakeOver: () => void): () => void {
  return listen(TAKING_OVER, onTakeOver);
}
