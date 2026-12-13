'use client';

import { useEffect, useState } from 'react';
import { useLater } from '@/hooks/useLater';
import { announceSignedIn, listenForTakeOver } from '@/lib/auth/signin-signal';

/** How long to wait for the "Check your email" tab to answer. */
const LISTEN_MS = 3000;

/**
 * The tab a sign-in link opened (it arrives with ?via=email, set by
 * app/signin/SignInForm.tsx). If the tab that asked for the link is still
 * open, it answers that it's moving on to the account, and this tab offers
 * to be closed instead of leaving two signed-in tabs. Nobody answers (that
 * tab was closed, or the link was opened on another device or in Gmail's
 * own browser): nothing shows, and this tab is the account as usual.
 *
 * Browsers only let a page close tabs it opened itself, and Gmail opened
 * this one, so "Close this tab" may be refused; then it says how.
 * Used on /account and /desk, where the link lands.
 */
export default function EmailLinkTab() {
  const [shown, setShown] = useState(false);
  const [closeRefused, setCloseRefused] = useState(false);
  const later = useLater();

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('via') !== 'email') return;

    const stop = listenForTakeOver(() => setShown(true));
    announceSignedIn();
    const timer = window.setTimeout(() => {
      stop();
      // Tidy the address, so a reload or a bookmark doesn't ask again. Read
      // it as it is now: a tab or inbox click in these 3 s may have changed
      // it, and putting back the opening address would undo that click.
      const now = new URL(window.location.href);
      if (!now.searchParams.has('via')) return;
      now.searchParams.delete('via');
      window.history.replaceState(null, '', now);
    }, LISTEN_MS);
    return () => {
      stop();
      window.clearTimeout(timer);
    };
  }, []);

  if (!shown) return null;

  function closeTab() {
    window.close();
    // Still here a moment later: the browser kept it open.
    later(() => setCloseRefused(true), 300);
  }

  return (
    <div className="member-card stamp-card" role="status">
      <span className="stamp-label">Signed in</span>
      <p className="member-title">You&rsquo;re signed in</p>
      <p className="member-copy">Your other tab has moved on to your account, so you can close this one.</p>
      {closeRefused && (
        <p className="member-hint">Your browser keeps this tab open. Close it with the &times; on the tab.</p>
      )}
      <div className="btn-row">
        <button type="button" className="btn btn-primary" onClick={closeTab}>
          Close this tab
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setShown(false)}>
          Stay here
        </button>
      </div>
    </div>
  );
}
