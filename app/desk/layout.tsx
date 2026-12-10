import type { ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { hasMemberRecord } from '@/lib/desk-members';
import { SIGNUP_DAILY_LIMIT, signupsToday } from '@/lib/members';
import SignOutButton from '@/components/SignOutButton';
import { librarian } from '@/lib/desk';
import { signupsOpen } from '@/lib/settings';
import { JOIN_FORM_URL } from '@/lib/site';
import DeskNav from './DeskNav';
import SignupsSwitch from './SignupsSwitch';

/**
 * The desk's frame (PLAN.md "Account and desk rework", B3): Inbox · Out now
 * · Waitlist · Members · Lend, a search box (members and books), the
 * "Sign-ups open / closed" switch (Q1), and My account and Sign out, around
 * every desk page. A sidebar on a laptop; tabs along the top on a phone,
 * with My account and Sign out at the bottom of the page. Anyone but
 * the librarian gets "not found" (each page checks again, and every action
 * does too).
 */
export default async function DeskLayout({ children }: { children: ReactNode }) {
  const me = await librarian();
  if (!me) notFound();
  // "My account" shows once the librarian has a member record (Map keepers K2).
  // Today's new sign-ups, against the daily limit (shown under the switch).
  const [open, hasAccount, today] = await Promise.all([
    signupsOpen(),
    hasMemberRecord(me.email),
    signupsToday().catch(() => null),
  ]);

  return (
    <div className="desk-frame">
      <aside className="desk-side" aria-label="The desk">
        <p className="desk-side-title">The desk</p>
        <form action="/desk/search" role="search" className="desk-side-search">
          <label>
            <span className="visually-hidden">Search members and books</span>
            <input type="search" name="q" placeholder="Members or books" autoComplete="off" />
          </label>
        </form>
        <DeskNav />
        <div className="desk-side-foot">
          <SignupsSwitch open={open} joinLinkSet={Boolean(JOIN_FORM_URL)} today={today} limit={SIGNUP_DAILY_LIMIT} />
          <DeskAccount email={me.email} hasAccount={hasAccount} className="desk-side-account" />
        </div>
      </aside>
      <div className="desk-main">{children}</div>
      {/* Phones: the same block at the bottom of the page instead (CSS shows
          one or the other), so Sign out isn't the first thing under the tabs. */}
      <DeskAccount email={me.email} hasAccount={hasAccount} className="desk-account-end" />
    </div>
  );
}

/** Who's signed in, then "My account" and Sign out: two matching buttons side by side (K5). */
function DeskAccount({ email, hasAccount, className }: { email: string; hasAccount: boolean; className: string }) {
  return (
    <div className={className}>
      <span className="desk-side-who">{email}</span>
      <div className="desk-side-buttons">
        {hasAccount && (
          <Link href="/account" className="btn btn-secondary">
            My account
          </Link>
        )}
        <SignOutButton />
      </div>
    </div>
  );
}
