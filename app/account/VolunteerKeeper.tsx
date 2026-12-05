'use client';

import { useActionState } from 'react';
import { volunteerToKeep, type VolunteerState } from './actions';

/**
 * Map keepers (K2): the Book Map line on /account. A keeper is told so (the
 * Map tab to edit places arrives in K3); someone who's offered is told it's
 * waiting; anyone else in good standing can offer.
 */
export default function VolunteerKeeper({ state }: { state: 'keeper' | 'offered' | 'none' }) {
  const [result, formAction, pending] = useActionState<VolunteerState>(volunteerToKeep, { status: 'idle' });

  if (state === 'keeper') {
    return <p className="member-copy">You&rsquo;re a map keeper. Thank you for keeping it live.</p>;
  }
  if (state === 'offered' || result.status === 'sent') {
    return <p className="member-copy">You&rsquo;ve offered to keep the map. I&rsquo;ll get back to you.</p>;
  }
  return (
    <>
      <p className="member-copy">
        The Book Map lists bookshops, libraries, raddiwalas and book clubs. Keepers mark places checked, closed
        or moved, fix their details and add new ones.
      </p>
      <form action={formAction} className="btn-row">
        <button type="submit" className="btn btn-secondary" disabled={pending}>
          {pending ? 'Sending…' : 'Volunteer to keep the map'}
        </button>
      </form>
      {result.status === 'error' && (
        <p className="member-error" role="alert">
          {result.message}
        </p>
      )}
    </>
  );
}
