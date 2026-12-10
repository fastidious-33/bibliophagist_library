import { NextResponse, type NextRequest } from 'next/server';
import { clearedHintCookie, HINT_COOKIE, hintCookie } from '@/lib/auth/hint';
import { getAuth, isAuthConfigured } from '@/lib/auth/server';
import { librarian } from '@/lib/desk';

/**
 * GET /api/me: who's signed in, for the header's account link
 * (components/AccountLink.tsx): their first name and whether they're the
 * librarian, so it can show "The desk" instead of "Your account". Asked
 * only when the "signed in here" hint is set (lib/auth/hint.ts); renews the
 * hint while the login lasts and clears it once it's gone. The librarians'
 * emails stay on the server (LIBRARIAN_EMAILS); this only ever answers
 * about the asker.
 */
export const dynamic = 'force-dynamic';

export interface Me {
  signedIn: boolean;
  /** First name from the login (Google gives one; an email-link login has none). */
  firstName?: string | null;
  librarian?: boolean;
}

export async function GET(request: NextRequest) {
  const secure = request.nextUrl.protocol === 'https:';
  const headers = new Headers({ 'Cache-Control': 'private, no-store' });

  let user: { name?: string | null } | undefined;
  if (isAuthConfigured) {
    try {
      const { data: session } = await getAuth().getSession();
      user = session?.user;
    } catch (error) {
      // Sign-in service unreachable: say so, and keep the hint for next time.
      console.error('/api/me: could not read the session', error);
      return NextResponse.json({ error: 'unavailable' }, { status: 503, headers });
    }
  }

  if (!user) {
    headers.append('Set-Cookie', clearedHintCookie(secure));
    return NextResponse.json({ signedIn: false } satisfies Me, { headers });
  }

  const isLibrarian = await librarian()
    .then(Boolean)
    .catch(() => false);
  headers.append('Set-Cookie', hintCookie(request.cookies.get(HINT_COOKIE)?.value || crypto.randomUUID(), secure));
  return NextResponse.json(
    {
      signedIn: true,
      firstName: user.name?.trim().split(/\s+/)[0] || null,
      librarian: isLibrarian,
    } satisfies Me,
    { headers },
  );
}
