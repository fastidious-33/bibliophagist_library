import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import Painting from '@/components/Painting';
import { getAuth, isAuthConfigured } from '@/lib/auth/server';
import { librarian } from '@/lib/desk';
import CloseThisTab from './CloseThisTab';

export const metadata: Metadata = {
  title: 'Signed in',
  robots: { index: false, follow: false },
};

// Personal: who's signed in decides where the button goes.
export const dynamic = 'force-dynamic';

/**
 * Where a sign-in link from the email lands (the callbackURL in
 * app/signin/SignInForm.tsx). The link opens in a new tab, and the tab
 * that asked for it moves on to the account by itself, so this one says
 * it can be closed. It must stay under /account: proxy.ts runs there, and
 * that's what turns the link into the login cookie. When there's no other
 * tab (it was closed, or the link was opened on another device or inside
 * the Gmail app), the second button is the way in.
 */
export default async function SignedInPage() {
  if (!isAuthConfigured) notFound();

  const { data: session } = await getAuth().getSession();
  if (!session?.user) redirect('/signin');
  const toDesk = Boolean(await librarian());

  return (
    <section className="section section--flush signin-room">
      <div className="member-card stamp-card">
        <Painting slot="signin" className="signin-card-painting" priority sizes="(max-width: 560px) 100vw, 480px" />
        <span className="stamp-label">Members</span>
        <h1 className="member-title">You&rsquo;re signed in</h1>
        <p className="member-copy">
          If you asked for the link in another tab, that tab has moved on by itself (or will as soon as you look at it),
          so you can close this one.
        </p>
        <CloseThisTab href={toDesk ? '/desk' : '/account'} label={toDesk ? 'Go to the desk' : 'Go to your account'} />
      </div>
    </section>
  );
}
