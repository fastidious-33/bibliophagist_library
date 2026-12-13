import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { isValidSignature, SIGNATURE_HEADER_NAME } from '@sanity/webhook';
import { sanityClient, isSanityConfigured } from '@/lib/sanity/client';
import { typesenseAdminClient, isTypesenseAdminConfigured, BOOKS_COLLECTION_NAME } from '@/lib/typesense/client';
import { BOOK_INDEX_FIELDS, bookToTypesenseDoc } from '@/lib/typesense/transform';
import { BOOKS_TAG } from '@/lib/search';
import { CONTENT_TAG } from '@/lib/sanity/content';
import { PLACES_TAG } from '@/lib/places';

// Sanity calls this whenever a book, a Librarian room document, or a Book
// Map region is published or deleted.
//
// Room documents (heading, subheading, entry): drop the cached room content
// (tag `content`, see lib/sanity/content.ts), so the room pages rebuild on
// their next visit. Nothing else to do.
//
// Books, two jobs:
// 1. Always: drop the cached catalog search index (tag `books`, see
//    lib/search/sanity.ts) so the next search reloads it from Sanity.
// 2. When Typesense is running: re-fetch that ONE document and upsert or
//    delete it in the index — the real-time counterpart to the container's
//    boot-time rebuild and scripts/sync-typesense.mjs.

const CONTENT_TYPES = ['heading', 'subheading', 'entry'];

// The Book Map's regions (its places live in Neon since Map keepers K1):
// drop the cached map (tag `places`, see lib/places.ts), so its pages
// rebuild on their next visit.
const PLACE_TYPES = ['region'];

const WEBHOOK_SECRET = process.env.SANITY_WEBHOOK_SECRET;

// The index's own field list (lib/typesense/transform.ts), so this can't
// drift from the transform or from the container's full rebuild.
const BOOK_BY_ID_QUERY = `*[_id == $id][0]{${BOOK_INDEX_FIELDS}}`;

export async function POST(request: NextRequest) {
  if (!WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'SANITY_WEBHOOK_SECRET is not configured.' }, { status: 500 });
  }

  // Signature verification needs the raw, unparsed body.
  const rawBody = await request.text();
  const signature = request.headers.get(SIGNATURE_HEADER_NAME) ?? '';
  const valid = await isValidSignature(rawBody, signature, WEBHOOK_SECRET);
  if (!valid) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  let payload: { _id?: string; _type?: string };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Malformed JSON body.' }, { status: 400 });
  }

  const { _id, _type } = payload;
  if (!_id) {
    return NextResponse.json({ error: 'Missing _id in webhook payload.' }, { status: 400 });
  }
  if (_type && CONTENT_TYPES.includes(_type)) {
    revalidateTag(CONTENT_TAG, { expire: 0 });
    return NextResponse.json({ revalidated: true, tag: CONTENT_TAG, id: _id });
  }
  if (_type && PLACE_TYPES.includes(_type)) {
    revalidateTag(PLACES_TAG, { expire: 0 });
    return NextResponse.json({ revalidated: true, tag: PLACES_TAG, id: _id });
  }
  if (_type && _type !== 'book') {
    // Defense in depth — the webhook's own filter (configured in Sanity's
    // dashboard) should already restrict this to books, room documents and
    // the Book Map's regions.
    return NextResponse.json({ ignored: true, reason: 'not a book, room or map document' });
  }

  revalidateTag(BOOKS_TAG, { expire: 0 });

  if (!isTypesenseAdminConfigured || !typesenseAdminClient) {
    return NextResponse.json({ revalidated: true, typesense: 'not configured', id: _id });
  }
  if (!isSanityConfigured || !sanityClient) {
    return NextResponse.json({ error: 'Sanity is not configured.' }, { status: 503 });
  }

  try {
    // Always re-fetch fresh from Sanity rather than trusting the webhook
    // payload's own shape — this also doubles as our delete-detection: if
    // the doc is gone, it was deleted (or never existed).
    // Read from Sanity's main store, not its CDN copy: the webhook can
    // arrive before the CDN has the just-published version.
    const freshBook = await sanityClient.withConfig({ useCdn: false }).fetch(BOOK_BY_ID_QUERY, { id: _id });

    if (!freshBook) {
      await typesenseAdminClient
        .collections(BOOKS_COLLECTION_NAME)
        .documents(_id)
        .delete()
        .catch((err) => {
          // Already absent from the index — not an error worth failing over.
          if (err?.httpStatus !== 404) throw err;
        });
      // Clear again now that Typesense has the change: a catalog search
      // cached between the first clear and this update would hold the old
      // results (app/catalog/page.tsx keeps them for 12 hours).
      revalidateTag(BOOKS_TAG, { expire: 0 });
      return NextResponse.json({ revalidated: true, deleted: true, id: _id });
    }

    const doc = bookToTypesenseDoc(freshBook);
    if (!doc) {
      // No slug, so no page: take any older copy out of the search too, or
      // it would still be found and lead to "not found". Publishing it again
      // with a slug puts it back.
      await typesenseAdminClient
        .collections(BOOKS_COLLECTION_NAME)
        .documents(_id)
        .delete()
        .catch((err) => {
          if (err?.httpStatus !== 404) throw err;
        });
      revalidateTag(BOOKS_TAG, { expire: 0 });
      return NextResponse.json({ revalidated: true, removed: true, reason: 'no slug', id: _id });
    }
    await typesenseAdminClient.collections(BOOKS_COLLECTION_NAME).documents().upsert(doc);
    // Same second clear as above, after the upsert.
    revalidateTag(BOOKS_TAG, { expire: 0 });
    return NextResponse.json({ revalidated: true, upserted: true, id: _id });
  } catch (err) {
    console.error('Sanity webhook -> Typesense sync failed:', err);
    return NextResponse.json({ error: 'Sync failed.' }, { status: 502 });
  }
}
