import type { ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { hasMemberRecord } from '@/lib/desk-members';
import SignOutButton from '@/components/SignOutButton';
import { librarian } from '@/lib/desk';
import { signupsOpen } from '@/lib/settings';
import { JOIN_FORM_URL } from '@/lib/site';
import DeskNav from './DeskNav';
import SignupsSwitch from './SignupsSwitch';

/**
 * The desk's frame (PLAN.md "Account and desk rework", B3): Inbox · Out now
 * · Waitlist · Members · Lend, a search box (members and books), the
 * "Sign-ups open / closed" switch (Q1), and Sign out, around every desk
 * page. A sidebar on a laptop; tabs along the top on a phone. Anyone but
 * the librarian gets "not found" (each page checks again, and every action
 * does too).
 */
export default async function DeskLayout({ children }: { children: ReactNode }) {
  const me = await librarian();
  if (!me) notFound();
  // "My account" shows once the librarian has a member record (Map keepers K2).
  const [open, hasAccount] = await Promise.all([signupsOpen(), hasMemberRecord(me.email)]);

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
          <SignupsSwitch open={open} joinLinkSet={Boolean(JOIN_FORM_URL)} />
          <div className="desk-side-account">
            <span className="desk-side-who">{me.email}</span>
            {/* K5: two matching buttons side by side. */}
            <div className="desk-side-buttons">
              {hasAccount && (
                <Link href="/account" className="btn btn-secondary">
                  My account
                </Link>
              )}
              <SignOutButton />
            </div>
          </div>
        </div>
      </aside>
      <div className="desk-main">{children}</div>
    </div>
  );
}
