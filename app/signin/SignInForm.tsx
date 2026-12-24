'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { InviteText } from '@/components/JoinOrInvite';
import { authClient } from '@/lib/auth/client';
import { listenForSignIn } from '@/lib/auth/signin-signal';
import type { SignupsStatus } from '@/lib/settings';
import type { SignInDestination } from './page';

type State = { kind: 'idle' } | { kind: 'busy' } | { kind: 'sent'; email: string } | { kind: 'error'; message: string };

const FALLBACK_ERROR = 'That didn’t work. Check the address and try again.';
const UNREACHABLE = 'Couldn’t reach the sign-in service. Try again.';

/**
 * Neon Auth normally answers in under a second; if it hasn't in 20, stop
 * waiting so the button doesn't say "Sending…" forever (e.g. the sign-in
 * settings are missing on a new branch). A late answer is ignored; at
 * worst the email still arrives.
 */
const TIMEOUT_MS = 20_000;

async function withinTimeout<T>(request: Promise<T>): Promise<T | 'timeout'> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), TIMEOUT_MS);
  });
  try {
    return await Promise.race([request, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** How often the waiting tab checks, and for how long (the link's lifetime). */
const POLL_MS = 5_000;
const WATCH_MS = 15 * 60_000;

/**
 * Q3 (PLAN.md): while this tab says "Check your email", the link opens in
 * another tab and signs in there. This tab notices and moves on to the
 * same destination: at once when that tab announces it (signin-signal),
 * when this tab is looked at again, and every few seconds while it's
 * visible, for up to 15 minutes. A full page load, so the header and
 * everything else arrive signed in. (A link opened in Gmail's own browser
 * on a phone has separate cookies; there this tab can't see the sign-in.)
 * The link's own tab lands on /account/signed-in, which says it can be
 * closed.
 */
function WaitForSignIn({ next }: { next: SignInDestination }) {
  useEffect(() => {
    const started = Date.now();
    let done = false;
    let checking = false;

    const check = async () => {
      if (done || checking) return;
      if (Date.now() - started > WATCH_MS) {
        window.clearInterval(timer);
        return;
      }
      checking = true;
      try {
        const { data } = await authClient.getSession();
        if (data?.user && !done) {
          done = true;
          window.location.assign(next);
        }
      } catch {
        // Couldn't ask just now; the next check tries again.
      } finally {
        checking = false;
      }
    };

    const whenVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    const timer = window.setInterval(whenVisible, POLL_MS);
    // Heard a sign-in: check at once, even if this tab is out of sight.
    const stopListening = listenForSignIn(() => void check());
    document.addEventListener('visibilitychange', whenVisible);
    window.addEventListener('focus', whenVisible);

    return () => {
      done = true;
      window.clearInterval(timer);
      stopListening();
      document.removeEventListener('visibilitychange', whenVisible);
      window.removeEventListener('focus', whenVisible);
    };
  }, [next]);

  return null;
}

/**
 * The two ways in: a sign-in link by email, or Google. Google comes back
 * to `next` (/account, or /desk for the librarian's sign-in); the email
 * link to /account/signed-in (in its own tab, while this one moves on to
 * `next`). Both must stay paths proxy.ts runs on: that's where the return
 * trip becomes the login cookie. The address is absolute because the link is opened from Neon
 * Auth's own site. `join` is the "New here?" line: the Join form link while
 * sign-ups are open, how to ask for an invite while they're closed (or to
 * try again tomorrow once the day is full), or
 * nothing (null, the librarian's sign-in).
 */
export default function SignInForm({
  next,
  join,
}: {
  next: SignInDestination;
  join: { status: SignupsStatus; url: string } | null;
}) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });
  const busy = state.kind === 'busy';

  const returnTo = () => `${window.location.origin}${next}`;

  async function sendLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    setState({ kind: 'busy' });
    try {
      const result = await withinTimeout(
        // The link opens in a new tab, while this one moves on by itself:
        // that tab lands on a page saying it can be closed. ?via=email
        // keeps it so when the sign-in is finished on /signin instead
        // (FinishSignIn.tsx): Neon Auth carries the link's extras there.
        authClient.signIn.magicLink({
          email: address,
          callbackURL: `${window.location.origin}/account/signed-in?via=email`,
        }),
      );
      if (result === 'timeout') {
        setState({ kind: 'error', message: UNREACHABLE });
      } else if (result.error) {
        setState({ kind: 'error', message: result.error.message || FALLBACK_ERROR });
      } else {
        setState({ kind: 'sent', email: address });
      }
    } catch {
      setState({ kind: 'error', message: UNREACHABLE });
    }
  }

  async function withGoogle() {
    setState({ kind: 'busy' });
    // On success the browser leaves for Google, so only a failure lands here.
    try {
      const result = await withinTimeout(authClient.signIn.social({ provider: 'google', callbackURL: returnTo() }));
      if (result === 'timeout') {
        setState({ kind: 'error', message: UNREACHABLE });
      } else if (result.error) {
        setState({ kind: 'error', message: result.error.message || 'Google sign-in didn’t start. Try again.' });
      }
    } catch {
      setState({ kind: 'error', message: UNREACHABLE });
    }
  }

  if (state.kind === 'sent') {
    return (
      <div className="member-sent" role="status">
        <WaitForSignIn next={next} />
        <p className="member-copy">
          Check your email. A sign-in link is on its way to <strong>{state.email}</strong>, and it works for 15 minutes.
        </p>
        <p className="member-hint">This tab will move on by itself once you&rsquo;ve signed in.</p>
        <p className="member-hint">
          Not there? Look in spam, or{' '}
          <button type="button" className="text-button" onClick={() => setState({ kind: 'idle' })}>
            send another
          </button>
          .
        </p>
      </div>
    );
  }

  return (
    <>
      <form className="member-form" onSubmit={sendLink}>
        <label htmlFor="signin-email" className="stamp-label">
          Email
        </label>
        <input
          id="signin-email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Sending…' : 'Email me a sign-in link'}
        </button>
      </form>

      <p className="member-or" aria-hidden="true">
        or
      </p>
      <button type="button" className="btn btn-secondary" onClick={withGoogle} disabled={busy}>
        Continue with Google
      </button>

      {state.kind === 'error' && (
        <p className="member-error" role="alert">
          {state.message}
        </p>
      )}

      {join && (
        <p className="member-hint">
          New here?{' '}
          {join.status === 'open' ? (
            <>
              <a href={join.url} target="_blank" rel="noopener noreferrer">
                Join the library
              </a>{' '}
              first.
            </>
          ) : (
            <InviteText full={join.status === 'full'} />
          )}
        </p>
      )}
    </>
  );
}
