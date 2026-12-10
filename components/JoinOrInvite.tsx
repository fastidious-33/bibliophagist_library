'use client';

import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { CONTACT, LIBRARY_EMAIL } from '@/lib/site';
import type { SignupsStatus } from '@/lib/settings';

/** True inside a JoinOrInvite showing "full for today", so <InviteText /> says so. */
const FullToday = createContext(false);

/**
 * Joining, as the desk's "Sign-ups open / closed" switch and the daily
 * limit have it (Q1; lib/members.ts SIGNUP_DAILY_LIMIT): shows `whenOpen`
 * (the Join form link, in whatever words) or `whenClosed` (usually with
 * <InviteText />). Full for today shows `whenClosed` too, and the
 * <InviteText /> in it says to try again tomorrow. Both are ready-made, so
 * server pages can pass them.
 *
 * A server page that already knows passes `status`; cached pages leave it
 * out, and it's asked once from /api/signups (shared by every instance on
 * the page). Until the answer arrives nothing shows, so the wrong one never
 * flashes.
 */
export default function JoinOrInvite({
  status: known,
  whenOpen,
  whenClosed = null,
}: {
  status?: SignupsStatus;
  whenOpen: ReactNode;
  whenClosed?: ReactNode;
}) {
  const [fetched, setFetched] = useState<SignupsStatus | null>(null);

  useEffect(() => {
    if (known !== undefined) return;
    let cancelled = false;
    askSignupsStatus().then((status) => {
      if (!cancelled) setFetched(status);
    });
    return () => {
      cancelled = true;
    };
  }, [known]);

  const status = known ?? fetched;
  if (status === null) return null;
  if (status === 'open') return <>{whenOpen}</>;
  return <FullToday value={status === 'full'}>{whenClosed}</FullToday>;
}

/** One request per page, however many places ask. */
let pending: Promise<SignupsStatus> | null = null;

function askSignupsStatus(): Promise<SignupsStatus> {
  // The browser's default cache mode, so Vercel's CDN copy (a minute) can answer.
  pending ??= fetch('/api/signups')
    .then((response) => (response.ok ? response.json() : {}))
    .then((body: { status?: unknown; open?: unknown }) => {
      if (body.status === 'open' || body.status === 'closed' || body.status === 'full') return body.status;
      return body.open === true ? 'open' : 'closed';
    })
    .catch((): SignupsStatus => 'closed');
  return pending;
}

/**
 * How to join while sign-ups aren't open: by invite, or (full for today,
 * from `full` or the JoinOrInvite around it) try again tomorrow.
 */
export function InviteText({ full }: { full?: boolean }) {
  const fullToday = use(FullToday);
  if (full ?? fullToday) {
    return <>Sign-ups are full for today. Please try again tomorrow.</>;
  }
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
