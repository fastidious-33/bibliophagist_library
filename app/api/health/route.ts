import { sanityClient, isSanityConfigured } from '@/lib/sanity';
import { checkTypesense } from '@/lib/typesense/health';

// Never cached, never prerendered — a cached health check tells you
// nothing about health right now.
export const dynamic = 'force-dynamic';

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };

  if (!isSanityConfigured || !sanityClient) {
    return Response.json({ status: 'error', reason: 'sanity-not-configured' }, { status: 503, headers });
  }

  try {
    // withConfig({ useCdn: false }) matters here: the default client reads
    // through Sanity's CDN, which would happily serve a cached count while
    // the API behind it is down — reporting healthy during an outage.
    const count = await sanityClient.withConfig({ useCdn: false }).fetch<number>('count(*[_type == "book"])');

    // M4 T3: search too. A Typesense problem doesn't fail the check (the
    // catalog falls back to Sanity); it's reported here and in the digest.
    const search = await checkTypesense().catch(() => null);
    return Response.json(
      {
        status: 'ok',
        books: count,
        search:
          search === null
            ? 'sanity'
            : search.ok
              ? { typesense: 'ok', books: search.books }
              : { typesense: 'problem', problem: search.problem },
      },
      { status: 200, headers },
    );
  } catch (err) {
    console.error('Health check failed — Sanity unreachable:', err);
    return Response.json({ status: 'error', reason: 'sanity-unreachable' }, { status: 503, headers });
  }
}
