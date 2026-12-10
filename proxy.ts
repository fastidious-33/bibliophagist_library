import { NextResponse, type NextRequest } from 'next/server';
import { clearedHintCookie, HINT_COOKIE, hintCookie } from '@/lib/auth/hint';
import { getAuth, isAuthConfigured } from '@/lib/auth/server';

/**
 * Members-only pages (M3). Signed-out visitors to /account or /desk go to
 * the one sign-in page (/signin); from /desk with ?next=/desk, so they land
 * back on the desk. It also finishes a sign-in: Google and the email
 * links return to /account or /desk (the callbackURL /signin sets), and
 * this is what turns that return trip into the login cookie, so
 * callbackURL must stay on a path listed in the matcher below. When it
 * can't (the browser didn't send the cookie that goes with the link), the
 * visitor lands on /signin, which finishes the sign-in itself
 * (app/signin/FinishSignIn.tsx) and then comes back through here.
 *
 * It also keeps the "signed in here" hint (lib/auth/hint.ts): set when
 * someone gets through signed in, cleared when they're sent to sign in.
 *
 * It runs only on those paths, so every other page stays cached and never
 * waits on it. Whether you're the librarian is checked by /desk itself.
 */
type Middleware = ReturnType<ReturnType<typeof getAuth>['middleware']>;

let forAccount: Middleware | undefined;
let forDesk: Middleware | undefined;

const LOGIN_PATH = '/signin';

export default async function proxy(request: NextRequest) {
  // Without the sign-in settings (Vercel before launch), let the request
  // through: the page shows what it would without a login.
  if (!isAuthConfigured) return NextResponse.next();

  let response: NextResponse;
  if (request.nextUrl.pathname.startsWith('/desk')) {
    forDesk ??= getAuth().middleware({ loginUrl: `${LOGIN_PATH}?next=/desk` });
    response = await forDesk(request);
  } else {
    forAccount ??= getAuth().middleware({ loginUrl: LOGIN_PATH });
    response = await forAccount(request);
  }

  // Appended as a header, not with response.cookies.set(): that rewrites
  // every Set-Cookie from its own list and would drop the login cookies
  // the middleware appended.
  const secure = request.nextUrl.protocol === 'https:';
  const location = response.headers.get('location');
  const toSignIn = location !== null && new URL(location, request.url).pathname === LOGIN_PATH;
  const hint = request.cookies.get(HINT_COOKIE)?.value;
  if (toSignIn) {
    if (hint) response.headers.append('Set-Cookie', clearedHintCookie(secure));
  } else if (!hint) {
    response.headers.append('Set-Cookie', hintCookie(crypto.randomUUID(), secure));
  }
  return response;
}

export const config = {
  matcher: ['/account/:path*', '/desk/:path*'],
};
