'use client';

import { useState, useTransition } from 'react';
import { RequestForm } from '@/components/BorrowPanel';
import { joinWaitlist, removeFromWishlist } from './actions';

/** What a wishlist row offers: request it (on the shelf), join its line (on loan), or neither. */
export type WishAction = 'request' | 'waitlist' | null;

/**
 * The buttons on one Wishlist row (/account): "Request it now" opens the
 * book page's request form right here; "Join the waitlist"; and Remove.
 * Requesting or joining takes the book off the list on the server, and the
 * page re-renders without it (revalidatePath in the actions).
 */
export default function WishlistRow({ bookId, title, action }: { bookId: string; title: string; action: WishAction }) {
  const [requesting, setRequesting] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (requesting) {
    return (
      <div className="wishlist-request">
        <RequestForm bookId={bookId} onSent={() => setRequesting(false)} onCancel={() => setRequesting(false)} />
      </div>
    );
  }

  return (
    <>
      <div className="wishlist-actions">
        {action === 'request' && (
          <button type="button" className="btn btn-primary" onClick={() => setRequesting(true)}>
            Request it now
          </button>
        )}
        {action === 'waitlist' && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await joinWaitlist(bookId);
                setError(result.status === 'error' ? (result.message ?? 'That didn’t work. Try again.') : null);
              })
            }
          >
            {pending ? 'Joining…' : 'Join the waitlist'}
          </button>
        )}
        <button
          type="button"
          className="text-button"
          disabled={pending}
          onClick={() => {
            if (window.confirm(`Take “${title}” off your wishlist?`)) {
              startTransition(() => removeFromWishlist(bookId));
            }
          }}
        >
          Remove
        </button>
      </div>
      {error && (
        <p className="member-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
