import { NextResponse, type NextRequest } from 'next/server';
import { getRandomBookSlug } from '@/lib/sanity';

/**
 * "Pull a random book": a random book from the shared cached list of every
 * book (M4 T2b), so a click costs no Sanity request. Nothing to pick (or
 * the list can't be had): the catalog instead.
 */
export async function GET(request: NextRequest) {
  let slug: string | undefined;
  try {
    slug = await getRandomBookSlug();
  } catch (err) {
    console.error('Random book pick failed — sending to the catalog:', err);
  }
  // 307 = temporary, so browsers never cache "random" as one fixed book.
  return NextResponse.redirect(new URL(slug ? `/catalog/${slug}` : '/catalog', request.url), 307);
}
