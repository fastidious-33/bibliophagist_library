'use client';

import { useActionState, useEffect, useState, useSyncExternalStore, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import type { Viewer } from '@/app/api/availability/route';
import {
  addToWishlist,
  joinWaitlist,
  leaveWaitlist,
  removeFromWishlist,
  requestBook,
  type RequestState,
} from '@/app/account/actions';
import { ordinal } from '@/app/account/format';
import { clearSignInHint, readSignInHint, subscribeNever } from '@/lib/auth/hint';
import JoinOrInvite, { InviteText } from '@/components/JoinOrInvite';
import { JOIN_FORM_URL } from '@/lib/site';
import Availability, { type BookAnswer } from './Availability';

/**
 * "Borrow it" on a book page (M3 A3, §5, §7). The page is cached for
 * everyone, so this asks /api/availability from the browser when the
 * "signed in here" hint is set (lib/auth/hint.ts), then shows the
 * availability badge and what they can do: the request form for an active
 * member with room and the book on the shelf, or why not. Without the hint
 * (or if that answer says they're signed out), visitors are invited to
 * sign in, with no request and no sign-in code loaded; the librarian sees
 * only the badge (lending happens at the desk).
 *
 * Under that, "Add to wishlist" for approved, active and paused members
 * (not for books already theirs, asked for or waited on), and for the
 * librarian how many wishlists the book is on.
 *
 * The server checks everything again when a request is sent.
 */
export default function BorrowPanel({ bookId }: { bookId: string }) {
  // '' = no hint; null while the page hydrates (the server can't see it).
  const hint = useSyncExternalStore(subscribeNever, readSignInHint, () => null);
  const [state, setState] = useState<{ hint: string; book: BookAnswer | null; viewer: Viewer | null } | null>(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!hint) return;
    let cancelled = false;
    fetch(`/api/availability?ids=${encodeURIComponent(bookId)}`, { cache: 'no-store' })
      .then((response) => {
        // The login has gone: drop the hint, so this shows "Sign in".
        if (response.status === 401) clearSignInHint();
        return response.ok ? response.json() : null;
      })
      .then((body: { books?: Record<string, BookAnswer>; viewer?: Viewer } | null) => {
        if (!cancelled) setState({ hint, book: body?.books?.[bookId] ?? null, viewer: body?.viewer ?? null });
      })
      .catch(() => {
        if (!cancelled) setState({ hint, book: null, viewer: null });
      });
    return () => {
      cancelled = true;
    };
  }, [hint, bookId, refresh]);

  if (hint === null) return null;

  if (!hint) {
    return (
      // One thought per line: who can borrow, members, newcomers.
      <p className="borrow-why">
        Members can request this book.
        <br />
        Already a member? <Link href="/signin">Sign in</Link>.
        <JoinOrInvite
          whenOpen={
            <>
              <br />
              New here?{' '}
              <a href={JOIN_FORM_URL} target="_blank" rel="noopener noreferrer">
                Join the library
              </a>
              .
            </>
          }
          whenClosed={
            <>
              <br />
              New here? <InviteText />
            </>
          }
        />
      </p>
    );
  }

  const answer = state?.hint === hint ? state : null;
  if (!answer) return null;
  const { book, viewer } = answer;
  const reload = () => setRefresh((n) => n + 1);

  // While it's out: the waitlist for active members (and the place of
  // anyone already in line, paused ones included: they keep it).
  const member = viewer?.kind === 'member' ? viewer : null;
  const waitlist =
    book &&
    !book.available &&
    member &&
    !member.holding[bookId] &&
    (member.status === 'active' || member.waiting[bookId] !== undefined)
      ? member
      : null;
  // Saving for later: members who can borrow now or soon, for books not
  // already theirs, asked for, or waited on.
  const wisher =
    member &&
    (member.status === 'approved' || member.status === 'active' || member.status === 'paused') &&
    !member.holding[bookId] &&
    member.waiting[bookId] === undefined
      ? member
      : null;
  const wishes = viewer?.kind === 'librarian' ? (viewer.wishes[bookId] ?? 0) : 0;
  // Sits beside Request / Join the waitlist, in the same row.
  const wish =
    wisher && book ? (
      <WishToggle
        bookId={bookId}
        saved={Boolean(wisher.wished[bookId])}
        full={wisher.wishlistCount >= wisher.wishlistLimit}
        max={wisher.wishlistLimit}
      />
    ) : null;

  return (
    <div className="borrow-panel">
      {book && <Availability book={book} />}
      {waitlist ? (
        <WaitlistArea
          bookId={bookId}
          place={waitlist.waiting[bookId]}
          count={waitlist.waitlists}
          max={waitlist.waitlistLimit}
          onChange={reload}
          wish={wish}
        />
      ) : (
        viewer &&
        book && <RequestArea bookId={bookId} available={book.available} viewer={viewer} onSent={reload} wish={wish} />
      )}
      {wishes > 0 && <p className="borrow-why">On {wishes === 1 ? '1 wishlist' : `${wishes} wishlists`}.</p>}
    </div>
  );
}

/**
 * The row under the badge: the main button (Request this book, Join the
 * waitlist) and the wishlist toggle side by side, wrapping on phones. Notes
 * and errors inside it take a line of their own. Nothing when both are empty.
 */
function ActionRow({ primary, wish }: { primary?: ReactNode; wish: ReactNode }) {
  if (!primary && !wish) return null;
  return (
    <div className="borrow-actions">
      {primary}
      {wish}
    </div>
  );
}

/**
 * "Add to wishlist" / "On your wishlist": one button with a bookmark
 * ribbon, filled once saved; tapping it again takes the book off. The
 * label says which, for screen readers too. The list itself is on the
 * account's Wishlist tab. The server checks again.
 *
 * A tap is one request: the button already knows its new state, so the
 * panel isn't asked again (the "list full" note can be a tap behind if
 * they save from two tabs at once; the server still enforces the cap).
 */
function WishToggle({ bookId, saved, full, max }: { bookId: string; saved: boolean; full: boolean; max: number }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // What the last tap did: the state from here on (the panel isn't re-asked).
  const [tapped, setTapped] = useState<boolean | null>(null);
  const on = tapped ?? saved;

  if (!on && full) {
    return (
      <p className="borrow-why borrow-note">
        Your wishlist has {max} books, the most. Remove one on <Link href="/account?tab=wishlist">your account</Link> to
        add this.
      </p>
    );
  }

  const toggle = () =>
    startTransition(async () => {
      if (on) {
        await removeFromWishlist(bookId);
      } else {
        const result = await addToWishlist(bookId);
        if (result.status === 'error') {
          setError(result.message ?? 'That didn’t work. Try again.');
          return;
        }
      }
      setError(null);
      setTapped(!on);
    });

  return (
    <>
      <button type="button" className="btn btn-secondary borrow-wish" disabled={pending} onClick={toggle}>
        <RibbonIcon filled={on} />
        {pending ? (on ? 'Removing…' : 'Adding…') : on ? 'On your wishlist' : 'Add to wishlist'}
      </button>
      {on && (
        <p className="borrow-note">
          <Link href="/account?tab=wishlist">See your wishlist</Link>
        </p>
      )}
      {error && (
        <p className="member-error borrow-note" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/** A bookmark ribbon: an outline to add, filled once the book is saved. */
function RibbonIcon({ filled }: { filled: boolean }) {
  return (
    <svg className="borrow-wish-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M6.5 3.5h11v17l-5.5-4.2-5.5 4.2z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * "Join the waitlist" while a book is out (PLAN.md "Account and desk
 * rework"): or their place in line, with Leave. The server checks again.
 */
function WaitlistArea({
  bookId,
  place,
  count,
  max,
  onChange,
  wish,
}: {
  bookId: string;
  place: number | undefined;
  count: number;
  max: number;
  onChange: () => void;
  wish: ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (place !== undefined) {
    return (
      <p className="borrow-why">
        You&rsquo;re {place === 1 ? 'first' : ordinal(place)} in line. I&rsquo;ll set it aside for you when it&rsquo;s
        your turn.{' '}
        <button
          type="button"
          className="text-button"
          disabled={pending}
          onClick={() => {
            if (!window.confirm('Leave the waitlist? You’d lose your place.')) return;
            startTransition(async () => {
              await leaveWaitlist(bookId);
              onChange();
            });
          }}
        >
          {pending ? 'Leaving…' : 'Leave'}
        </button>
      </p>
    );
  }

  if (count >= max) {
    return (
      <>
        <p className="borrow-why">
          It&rsquo;s on loan. You&rsquo;re on {max} waitlists, the most at once: leave one on{' '}
          <Link href="/account?tab=waitlist">your account</Link> to join this one.
        </p>
        <ActionRow wish={wish} />
      </>
    );
  }

  return (
    <>
      <p className="borrow-why">
        It&rsquo;s on loan. Join the waitlist and I&rsquo;ll set it aside for you when it&rsquo;s your turn.
      </p>
      <ActionRow
        primary={
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await joinWaitlist(bookId);
                if (result.status === 'error') setError(result.message ?? 'That didn’t work. Try again.');
                else onChange();
              })
            }
          >
            {pending ? 'Joining…' : 'Join the waitlist'}
          </button>
        }
        wish={wish}
      />
      {error && (
        <p className="member-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/** Why a signed-in person can't request this book, or null if they can. */
function whyNot(viewer: Viewer, bookId: string, available: boolean): ReactNode | null {
  if (viewer.kind === 'librarian') return '';
  if (viewer.kind === 'not_joined') {
    return (
      <JoinOrInvite
        whenOpen={
          <>
            <a href={JOIN_FORM_URL} target="_blank" rel="noopener noreferrer">
              Join the library
            </a>{' '}
            to borrow books.
          </>
        }
        whenClosed={
          <>
            Members can borrow books. <InviteText />
          </>
        }
      />
    );
  }
  const held = viewer.holding[bookId];
  if (held === 'loan') return 'You have this book.';
  if (held === 'request')
    return (
      <>
        You&rsquo;ve asked for this one. It&rsquo;s on <Link href="/account">your account</Link>.
      </>
    );
  switch (viewer.status) {
    case 'pending':
      return 'Your sign-up is waiting for approval.';
    case 'approved':
      return (
        <>
          Pay the deposit and membership to start borrowing. <Link href="/account">Your account</Link> has the details.
        </>
      );
    case 'paused':
      return 'Return your overdue book first, then you can request another.';
    case 'declined':
    case 'left':
      return '';
  }
  if (viewer.open >= viewer.limit) {
    return (
      <>
        You have {viewer.limit} books out or requested, the most at once. See <Link href="/account">your account</Link>.
      </>
    );
  }
  if (!available) return 'It’s on loan. Check back once it’s returned.';
  return null;
}

function RequestArea({
  bookId,
  available,
  viewer,
  onSent,
  wish,
}: {
  bookId: string;
  available: boolean;
  viewer: Viewer;
  onSent: () => void;
  wish: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <p className="borrow-why" role="status">
        Requested. I&rsquo;ll be in touch about the handover; it&rsquo;s on <Link href="/account">your account</Link>{' '}
        meanwhile.
      </p>
    );
  }

  const reason = whyNot(viewer, bookId, available);
  if (reason === '') return <ActionRow wish={wish} />;
  if (reason !== null) {
    return (
      <>
        <p className="borrow-why">{reason}</p>
        <ActionRow wish={wish} />
      </>
    );
  }

  if (!open) {
    return (
      <ActionRow
        primary={
          <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
            Request this book
          </button>
        }
        wish={wish}
      />
    );
  }

  // The form keeps the full width; the toggle stays above it.
  return (
    <>
      <ActionRow wish={wish} />
      <RequestForm
        bookId={bookId}
        onSent={() => {
          setSent(true);
          setOpen(false);
          onSent();
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

/**
 * The request form: in person or by courier (with the address), and a
 * note. Here on the book page, and on the account's Wishlist tab
 * ("Request it now"). The server checks everything again.
 */
export function RequestForm({
  bookId,
  onSent,
  onCancel,
}: {
  bookId: string;
  onSent: () => void;
  onCancel: () => void;
}) {
  const [courier, setCourier] = useState(false);
  const [state, formAction, pending] = useActionState<RequestState, FormData>(
    async (previous, form) => {
      const result = await requestBook(previous, form);
      if (result.status === 'sent') onSent();
      return result;
    },
    { status: 'idle' },
  );

  return (
    <form action={formAction} className="borrow-form">
      <input type="hidden" name="bookId" value={bookId} />
      <fieldset className="borrow-handover">
        <legend>How would you like it?</legend>
        <label>
          <input type="radio" name="handover" value="in_person" defaultChecked onChange={() => setCourier(false)} /> In
          person
        </label>
        <label>
          <input type="radio" name="handover" value="courier" onChange={() => setCourier(true)} /> By courier (you pay
          the courier)
        </label>
      </fieldset>
      {courier && (
        <label>
          <span>Address to courier it to</span>
          <textarea name="courierAddress" rows={3} maxLength={500} required autoComplete="street-address" />
          <span className="borrow-hint">Deleted once the book is back.</span>
        </label>
      )}
      <label>
        <span>A note to me (optional)</span>
        <textarea name="note" rows={2} maxLength={500} />
      </label>
      {state.status === 'error' && (
        <p className="member-error" role="alert">
          {state.message}
        </p>
      )}
      <div className="btn-row">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Sending…' : 'Send request'}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={pending}>
          Cancel
        </button>
      </div>
    </form>
  );
}
