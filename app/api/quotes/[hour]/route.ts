import { NextResponse } from 'next/server';
import { HOURS, hourQuotes } from '@/lib/quotes/serve';

// Built once per deploy: 24 static files (00–23), served from the CDN with
// no function calls. Any other hour is a 404. If this ever needs the
// request, drop generateStaticParams and these two lines, and the same URL
// becomes a live route.
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return HOURS.map((hour) => ({ hour }));
}

/**
 * One hour of the literary clock: GET /api/quotes/14 → that hour's shown
 * quotes, plus the last quote before it (lib/quotes/serve.ts). The browser
 * keeps it for a day; a deploy with new decisions brings new files.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ hour: string }> }) {
  const { hour } = await params;
  const body = hourQuotes(hour);
  if (!body) return NextResponse.json({ error: 'No such hour.' }, { status: 404 });
  return NextResponse.json(body, {
    headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=86400' },
  });
}
