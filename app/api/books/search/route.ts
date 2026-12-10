import { NextRequest, NextResponse } from 'next/server';
import { searchBooks } from '@/lib/search';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const result = await searchBooks(searchParams);
    // Plain views (filters, sort, page) can be reused for 10 minutes by
    // Vercel's cache (a publish can't clear this one, so it just expires).
    // Typed searches are endless, so those stay fresh.
    const typed = (searchParams.get('q') ?? '').trim() !== '';
    return NextResponse.json(result, {
      headers: typed ? undefined : { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' },
    });
  } catch (err) {
    console.error('Catalog search failed:', err);
    return NextResponse.json({ error: 'Search failed. Please try again.' }, { status: 502 });
  }
}
