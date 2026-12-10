import { signupsOpen } from '@/lib/settings';
import { JOIN_FORM_URL } from '@/lib/site';

/**
 * GET /api/signups: whether sign-ups are open (Q1), for pages that are
 * cached for everyone (book pages, /borrow) and so ask from the browser.
 * Public: it says only open or closed. Open needs the Join form's address
 * to be set too.
 *
 * Vercel's CDN keeps the answer for a minute, so most visits don't run
 * this at all; after the desk's switch flips, some visitors may see the
 * old button for about that long. Browsers don't keep it (max-age=0).
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  const open = Boolean(JOIN_FORM_URL) && (await signupsOpen());
  return Response.json(
    { open },
    { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' } },
  );
}
