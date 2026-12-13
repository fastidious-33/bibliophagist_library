import { getAllBooks } from '@/lib/search';
import { toStoryBook, type StoryBook } from '@/lib/story';
import { storyBase, storyVersion, type StoryBase } from '@/lib/story-view';

/**
 * The server's side of /story (server only: it reads the cached book list).
 * The page and the /api/story routes all start here.
 */

export type StoryData = {
  /** The list's fingerprint (storyVersion): part of every view's address. */
  version: string;
  books: StoryBook[];
  /** The shelf-wide part of the story. */
  base: StoryBase;
};

/**
 * Kept per server instance until the version changes, so a view request
 * only does its own selection's counting, not the shelf-wide part again.
 */
let kept: StoryData | undefined;

/**
 * The cached book list (getAllBooks: refreshed on publish), its version and
 * the story's base. The deployment is part of the version, so new code never
 * serves a view under an address an older deployment used. Throws if the
 * list can't be had.
 */
export async function getStoryData(): Promise<StoryData> {
  const list = await getAllBooks();
  const version = storyVersion(list, process.env.VERCEL_DEPLOYMENT_ID ?? '');
  if (kept?.version !== version) {
    const books = list.map(toStoryBook);
    kept = { version, books, base: storyBase(books) };
  }
  return kept;
}

/**
 * For an answer whose address carries the current version: it can't change,
 * so Vercel's edge keeps it for a year and the browser for an hour (a new
 * deployment clears the edge anyway).
 */
export const STORY_CACHE = 'public, max-age=3600, s-maxage=31536000';

/** For anything else: an old version, or a genre or family that isn't on the shelves. */
export const NO_STORE = 'no-store';
