import { signupsOpen } from '@/lib/settings';
import { JOIN_FORM_URL } from '@/lib/site';

/**
 * GET /api/signups: whether sign-ups are open (Q1), for pages that are
 * cached for everyone (book pages, /borrow) and so ask from the browser.
 * Public: it says only open or closed. Open needs the Join form's address
 * to be set too.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  const open = Boolean(JOIN_FORM_URL) && (await signupsOpen());
  return Response.json({ open }, { headers: { 'Cache-Control': 'no-store' } });
}
