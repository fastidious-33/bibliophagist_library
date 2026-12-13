'use client';

import { useActionState } from 'react';
import CopyText from '@/app/account/CopyText';
import { setSignupsAction, type SignupsState } from './actions';

/**
 * "Sign-ups: Open | Closed" (Q1) at the foot of the desk's sidebar: a
 * two-part switch with the current state filled in; pressing the other half
 * flips it. Open, the site links the Join form; closed, it says sign-ups
 * are by invite. If saving fails, a note says so here and the desk carries
 * on. Under it: today's new sign-ups against the daily limit (null when
 * they couldn't be counted). Then "Copy Join link", the Join form's
 * address to send to someone you're inviting (open or closed alike), shown
 * as text too in case the browser blocks copying.
 */
export default function SignupsSwitch({
  open,
  joinUrl,
  today,
  limit,
}: {
  open: boolean;
  /** The Join form's address; empty when NEXT_PUBLIC_JOIN_FORM_URL isn't set. */
  joinUrl: string;
  today: number | null;
  limit: number;
}) {
  const [state, formAction, pending] = useActionState<SignupsState, FormData>(setSignupsAction, {});
  const full = today !== null && today >= limit;

  return (
    <form action={formAction} className="desk-signups" aria-labelledby="desk-signups-label">
      <span id="desk-signups-label" className="desk-signups-label">
        Sign-ups
      </span>
      <span className="desk-signups-switch" role="group" aria-labelledby="desk-signups-label">
        <button
          type="submit"
          name="open"
          value="true"
          className={open ? 'is-on is-open' : undefined}
          aria-pressed={open}
          disabled={pending || open}
        >
          Open
        </button>
        <button
          type="submit"
          name="open"
          value="false"
          className={open ? undefined : 'is-on'}
          aria-pressed={!open}
          disabled={pending || !open}
        >
          Closed
        </button>
      </span>
      <span className="desk-signups-hint">
        {pending ? 'Saving…' : open ? 'Join link shown on the site' : 'Invite only'}
      </span>
      {today !== null && (
        <span className={full ? 'desk-signups-warning' : 'desk-signups-hint'}>
          {full ? `Full for today (${limit}): new sign-ups refused` : `${today} of ${limit} new today`}
        </span>
      )}
      {joinUrl ? (
        <span className="desk-signups-invite">
          <CopyText text={joinUrl} label="Copy Join link" className="btn btn-secondary" />
          <span className="desk-signups-hint desk-signups-link">{joinUrl}</span>
        </span>
      ) : (
        <span className="desk-signups-warning">No Join form link is set.</span>
      )}
      {state.error && (
        <span className="desk-signups-warning" role="alert">
          {state.error}
        </span>
      )}
    </form>
  );
}
