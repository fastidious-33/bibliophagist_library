import { sanityClient, isSanityConfigured } from '@/lib/sanity';
import { checkTypesense } from '@/lib/typesense/health';

// Never prerendered. Vercel's CDN keeps each answer for a minute (browsers
// don't keep it): fresh enough to tell you about now, and anyone calling
// it over and over costs at most one real Sanity and Typesense check a
// minute, not one each.
export const dynamic = 'force-dynamic';

export async function GET() {
  const headers = { 'Cache-Control': 'public, max-age=0, s-maxage=60' };

  if (!isSanityConfigured || !sanityClient) {
    return Response.json({ status: 'error', reason: 'sanity-not-configured' }, { status: 503, headers });
  }

  try {
    // withConfig({ useCdn: false }) matters here: the default client reads
    // through Sanity's CDN, which would happily serve a cached count while
    // the API behind it is down — reporting healthy during an outage.
    const count = await sanityClient.withConfig({ useCdn: false }).fetch<number>('count(*[_type == "book"])');

    // M4 T3: search too. A Typesense problem doesn't fail the check (the
    // catalog falls back to Sanity). This public answer says only
    // "problem"; what's wrong (and what to do) goes to the log here and to
    // the librarian's digest, which runs its own check.
    const search = await checkTypesense().catch(() => null);
    if (search && !search.ok) console.error('Health:', search.problem);
    return Response.json(
      {
        status: 'ok',
        books: count,
        search:
          search === null
            ? 'sanity'
            : search.ok
              ? { typesense: 'ok', books: search.books }
              : { typesense: 'problem' },
      },
      { status: 200, headers },
    );
  } catch (err) {
    console.error('Health check failed — Sanity unreachable:', err);
    return Response.json({ status: 'error', reason: 'sanity-unreachable' }, { status: 503, headers });
  }
}
