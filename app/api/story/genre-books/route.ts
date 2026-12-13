import { NextRequest, NextResponse } from 'next/server';
import { genreBookPoints } from '@/lib/story';
import { NO_STORE, STORY_CACHE, getStoryData } from '@/lib/story-server';

export const dynamic = 'force-dynamic';

/**
 * One genre's books as dots, for when its bubble on /story is opened:
 * GET /api/story/genre-books?g=<genre>&v=<version>. The one list on the
 * page that grows with the library, so it's fetched only when asked for.
 * Cached as the views are (app/api/story/view): only when the version
 * matches. A genre that isn't on the shelves is a 404.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const genre = params.get('g') ?? '';
  const asked = params.get('v') ?? '';
  try {
    const { version, books, base } = await getStoryData();
    if (!base.genres.some((g) => g.tag === genre)) {
      return NextResponse.json({ error: 'No such genre.' }, { status: 404, headers: { 'Cache-Control': NO_STORE } });
    }
    const { points, left } = genreBookPoints(books, genre);
    return NextResponse.json(
      { version, points, left },
      { headers: { 'Cache-Control': asked === version ? STORY_CACHE : NO_STORE } },
    );
  } catch (err) {
    console.error('A genre’s books could not be loaded for the story:', err);
    return NextResponse.json(
      { error: 'The genre’s books couldn’t be loaded. Please try again.' },
      { status: 502, headers: { 'Cache-Control': NO_STORE } },
    );
  }
}
