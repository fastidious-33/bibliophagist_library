/**
 * The "signed in on this browser" hint: a second, small cookie beside the
 * real login cookie, which pages can't read (it's HttpOnly). It holds a
 * random value, nothing about the person, and is never trusted for
 * anything: it only tells the header and book pages whether it's worth
 * asking the server who's signed in. Without it they show "Sign in" at once
 * and load no sign-in code (the same idea as GitHub's `logged_in` cookie).
 *
 * Set by proxy.ts when someone reaches /account or /desk signed in (which
 * includes finishing a sign-in) and renewed by /api/me; cleared by /api/me
 * when the login has gone, by proxy.ts when it sends someone to /signin,
 * and by signing out or deleting the account.
 *
 * No React or sign-in code here: proxy.ts and the API import it too.
 */

export const HINT_COOKIE = 'library-signed-in';

const MAX_AGE = 60 * 60 * 24 * 30;

/** A Set-Cookie header value that sets (or renews) the hint. */
export function hintCookie(value: string, secure: boolean): string {
  return `${HINT_COOKIE}=${value}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/** A Set-Cookie header value that removes the hint. */
export function clearedHintCookie(secure: boolean): string {
  return `${HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/** In the browser: the hint's value, or '' when there's none. */
export function readSignInHint(): string {
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${HINT_COOKIE}=([^;]*)`));
  return match?.[1] ?? '';
}

/** In the browser: remove the hint (signing out, or the server said the login has gone). */
export function clearSignInHint(): void {
  document.cookie = `${HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/**
 * For useSyncExternalStore: cookies have no change event, so components
 * read the hint again on each render (the header re-renders on every
 * page change; setting state after an answer re-renders too).
 */
export function subscribeNever(): () => void {
  return () => {};
}
