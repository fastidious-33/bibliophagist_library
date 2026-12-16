import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import Painting from '@/components/Painting';
import { getAuth, isAuthConfigured } from '@/lib/auth/server';
import { signupsStatus } from '@/lib/settings';
import { JOIN_FORM_URL } from '@/lib/site';
import FinishSignIn from './FinishSignIn';
import SignInForm from './SignInForm';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

// Personal: whether you're already signed in decides what it shows.
export const dynamic = 'force-dynamic';

/**
 * Where a sign-in ends up: back at the desk when it started there
 * (?next=/desk, where proxy.ts sends signed-out visits to /desk); every
 * other sign-in at /account. Only these two, so the page can't be used to
 * send anyone to another site. The page itself is the same for everyone:
 * one login for members and the librarian (Map keepers, 2026-12-04).
 */
export type SignInDestination = '/account' | '/desk';

function destination(value: string | string[] | undefined): SignInDestination {
  return value === '/desk' ? '/desk' : '/account';
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Before launch the live site has no sign-in settings: no page either.
  if (!isAuthConfigured) notFound();

  const params = await searchParams;
  const next = destination(params.next);

  const { data: session } = await getAuth().getSession();
  if (session?.user) redirect(next);

  // An email link or Google whose return trip proxy.ts couldn't finish
  // arrives here with this one-time code: finish it in the browser.
  const finishing = Boolean(params.neon_auth_session_verifier);
  // ...from an email link (SignInForm's callbackURL): it ends on the
  // "You're signed in" page, as when proxy.ts finishes it.
  const fromEmail = params.via === 'email';
  // "New here?": the Join form while sign-ups are open, the invite line
  // while they're closed (the desk's switch), or try again tomorrow once
  // the day's sign-ups are full.
  const join = { status: JOIN_FORM_URL ? await signupsStatus() : ('closed' as const), url: JOIN_FORM_URL };

  return (
    <section className="section section--flush signin-room">
      <div className="member-card stamp-card">
        <Painting slot="signin" className="signin-card-painting" priority sizes="(max-width: 560px) 100vw, 480px" />
        <span className="stamp-label">Members</span>
        {finishing ? (
          <FinishSignIn next={next} fromEmail={fromEmail} join={join} />
        ) : (
          <>
            <h1 className="member-title">Sign in</h1>
            <p className="member-copy">
              No password: I&rsquo;ll email you a link, or you can use Google. Use the email you joined with.
            </p>
            <SignInForm next={next} join={join} />
            <p className="member-hint">
              What I keep about you, and why: <Link href="/privacy">the privacy page</Link>.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
