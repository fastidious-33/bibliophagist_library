import { signupsStatus } from '@/lib/settings';
import { JOIN_FORM_URL } from '@/lib/site';

/**
 * GET /api/signups: whether sign-ups are open, closed (by invite, Q1) or
 * full for today (lib/members.ts SIGNUP_DAILY_LIMIT), for pages that are
 * cached for everyone (book pages, /borrow) and so ask from the browser.
 * Public: it says only that. Open needs the Join form's address to be set
 * too. `open` stays for pages still running older code.
 *
 * Vercel's CDN keeps the answer for a minute, so most visits don't run
 * this at all; after the desk's switch flips or the day fills, some
 * visitors may see the old button for about that long (the join route
 * still refuses past the limit). Browsers don't keep it (max-age=0).
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  const status = JOIN_FORM_URL ? await signupsStatus() : 'closed';
  return Response.json(
    { open: status === 'open', status },
    { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' } },
  );
}
