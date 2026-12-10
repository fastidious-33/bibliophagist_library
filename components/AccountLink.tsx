'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Me } from '@/app/api/me/route';
import { readSignInHint, subscribeNever } from '@/lib/auth/hint';
import { announceSignedIn } from '@/lib/auth/signin-signal';

/**
 * The header's top-right corner (M3): "Sign in"; your first name once you
 * are, linking to /account; or "The desk" for the librarian, linking to
 * /desk. It's worked out in the browser after the page appears, so every
 * page stays cached for everyone. Only rendered when the site has sign-in
 * set up (layout.tsx).
 *
 * No sign-in code loads here. Without the "signed in here" hint
 * (lib/auth/hint.ts) it's "Sign in" straight away, with no request. With
 * it, one request to /api/me gives the name and whether you're the
 * librarian; the link stays hidden until then, so a signed-in reader
 * doesn't see "Sign in" (or the librarian their name) flash first. The
 * header lives in the layout, so moving between pages doesn't ask again;
 * it asks again only when the hint changes (a sign-out and a new sign-in).
 *
 * An email-link login has no name, so it reads "Your account".
 */
export default function AccountLink() {
  const pathname = usePathname();
  // '' = no hint; null while the page hydrates (the server can't see it).
  const hint = useSyncExternalStore(subscribeNever, readSignInHint, () => null);
  const [answer, setAnswer] = useState<{ hint: string; me: Me | null } | null>(null);

  useEffect(() => {
    if (!hint) return;
    let cancelled = false;
    fetch('/api/me', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((me: Me | null) => {
        if (!cancelled) setAnswer({ hint, me });
      })
      .catch(() => {
        if (!cancelled) setAnswer({ hint, me: null });
      });
    return () => {
      cancelled = true;
    };
  }, [hint]);

  // The answer for this hint (not one from before a sign-out); undefined while asking.
  const me = hint && answer?.hint === hint ? answer.me : undefined;
  const signedIn = me?.signedIn === true;

  // Signed in on this page: tell any tab still waiting on "Check your
  // email" (Q3), so it moves on too. Once per login per page load.
  useEffect(() => {
    if (signedIn) announceSignedIn();
  }, [signedIn]);

  const isLibrarian = signedIn && me?.librarian === true;
  const href = isLibrarian ? '/desk' : signedIn ? '/account' : '/signin';
  const label = isLibrarian ? 'The desk' : signedIn ? me?.firstName || 'Your account' : 'Sign in';
  const isHere = isLibrarian
    ? pathname.startsWith('/desk') || pathname === '/signin'
    : pathname === '/account' || pathname === '/signin';
  const pending = hint === null || (hint !== '' && me === undefined);

  return (
    <Link
      href={href}
      prefetch={false}
      className={`account-link${isHere ? ' is-active' : ''}${pending ? ' is-pending' : ''}`}
      aria-current={isHere ? 'page' : undefined}
    >
      {label}
    </Link>
  );
}
