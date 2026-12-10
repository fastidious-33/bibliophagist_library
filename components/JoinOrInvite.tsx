'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { CONTACT, LIBRARY_EMAIL } from '@/lib/site';

/**
 * Joining, as the desk's "Sign-ups open / closed" switch has it (Q1):
 * shows `whenOpen` (the Join form link, in whatever words) or `whenClosed`
 * (usually with <InviteText />). Both are ready-made, so server pages can
 * pass them.
 *
 * A server page that already knows passes `open`; cached pages leave it
 * out, and it's asked once from /api/signups (shared by every instance on
 * the page). Until the answer arrives nothing shows, so the wrong one never
 * flashes.
 */
export default function JoinOrInvite({
  open: known,
  whenOpen,
  whenClosed = null,
}: {
  open?: boolean;
  whenOpen: ReactNode;
  whenClosed?: ReactNode;
}) {
  const [fetched, setFetched] = useState<boolean | null>(null);

  useEffect(() => {
    if (known !== undefined) return;
    let cancelled = false;
    askSignupsOpen().then((open) => {
      if (!cancelled) setFetched(open);
    });
    return () => {
      cancelled = true;
    };
  }, [known]);

  const open = known ?? fetched;
  if (open === null) return null;
  return <>{open ? whenOpen : whenClosed}</>;
}

/** One request per page, however many places ask. */
let pending: Promise<boolean> | null = null;

function askSignupsOpen(): Promise<boolean> {
  // The browser's default cache mode, so Vercel's CDN copy (a minute) can answer.
  pending ??= fetch('/api/signups')
    .then((response) => (response.ok ? response.json() : { open: false }))
    .then((body: { open?: unknown }) => body.open === true)
    .catch(() => false);
  return pending;
}

/** How to join while sign-ups are closed. */
export function InviteText() {
  return (
    <>
      Sign-ups are by invite. DM me on{' '}
      <a href={CONTACT.instagram} target="_blank" rel="noopener noreferrer">
        Instagram @a.bibliophagist
      </a>
      , or <a href={`mailto:${LIBRARY_EMAIL}`}>email me</a>, and I&rsquo;ll send you the form.
    </>
  );
}
