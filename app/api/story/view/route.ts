import { NextRequest, NextResponse } from 'next/server';
import { NO_STORE, STORY_CACHE, getStoryData } from '@/lib/story-server';
import { isKnownSelection, parseSelectionKey, storyView } from '@/lib/story-view';

export const dynamic = 'force-dynamic';

/**
 * One selection's view of /story: GET /api/story/view?s=genre:<name>&v=<version>.
 * `s` is a selection key (lib/story-view.ts selectionKey; '' is the whole
 * shelf) and `v` the version the page was built with. The answer always
 * carries the current version and view; it's cached only when the version
 * matches and the selection is on the shelves, so the cache holds one
 * answer per real selection per version.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const key = params.get('s') ?? '';
  const asked = params.get('v') ?? '';
  const selection = key.length <= 200 ? parseSelectionKey(key) : undefined;
  if (selection === undefined) {
    return NextResponse.json(
      { error: 'That isn’t a selection.' },
      { status: 400, headers: { 'Cache-Control': NO_STORE } },
    );
  }
  try {
    const { version, books, base } = await getStoryData();
    const view = storyView(books, selection, base);
    // An unknown genre or family is still answered (with no books, as the
    // page shows for a ?genre= link to one), but never cached.
    const cache = asked === version && isKnownSelection(selection, base) ? STORY_CACHE : NO_STORE;
    return NextResponse.json({ version, view }, { headers: { 'Cache-Control': cache } });
  } catch (err) {
    console.error('A story view could not be built:', err);
    return NextResponse.json(
      { error: 'The story couldn’t be loaded. Please try again.' },
      { status: 502, headers: { 'Cache-Control': NO_STORE } },
    );
  }
}
