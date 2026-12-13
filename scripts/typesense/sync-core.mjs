import Typesense from 'typesense';
import { booksSchema, BOOKS_ALIAS, BOOKS_COLLECTION_PREFIX } from './schema.mjs';
import { fetchAllBooksFromSanity, bookToTypesenseDoc } from './transform.mjs';

/**
 * The sync (M4 T1). Writes always use the ADMIN key (TYPESENSE_API_KEY);
 * the site's searches use a separate search-only key (T2).
 */
function getTypesenseClient() {
  const { TYPESENSE_HOST, TYPESENSE_PORT, TYPESENSE_PROTOCOL, TYPESENSE_API_KEY } = process.env;
  if (!TYPESENSE_HOST || !TYPESENSE_API_KEY) {
    throw new Error('Missing TYPESENSE_HOST or TYPESENSE_API_KEY in the environment.');
  }
  return new Typesense.Client({
    nodes: [
      {
        host: TYPESENSE_HOST,
        port: Number(TYPESENSE_PORT) || 443,
        protocol: TYPESENSE_PROTOCOL || 'https',
      },
    ],
    apiKey: TYPESENSE_API_KEY,
    connectionTimeoutSeconds: 30,
  });
}

const notFound = (err) => err?.httpStatus === 404;

/** The collection the `books` alias points at now, or null. */
async function currentTarget(client) {
  try {
    const alias = await client.aliases(BOOKS_ALIAS).retrieve();
    return alias.collection_name ?? null;
  } catch (err) {
    if (notFound(err)) return null;
    throw err;
  }
}

/**
 * Full sync: fetch every book from Sanity, build a FRESH collection
 * (`books_<timestamp>`), fill it, then point the `books` alias at it in one
 * step and drop the old collection(s). So:
 *   - deleted books disappear (the old collection is thrown away);
 *   - schema changes apply (the new collection uses today's schema);
 *   - nobody searches a half-built index (the alias only moves when done).
 * Used by the container on every boot and by `npm run sync:typesense`.
 *
 * Safety: if Sanity returns no books, or nothing imports, the alias is left
 * where it was and the new collection is dropped, so a Sanity blip can
 * never empty the live index.
 */
export async function runFullSync() {
  const projectId = process.env.SANITY_PROJECT_ID || process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  const dataset = process.env.SANITY_DATASET || process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
  const client = getTypesenseClient();

  console.log(`Fetching books from Sanity (project ${projectId}, dataset ${dataset})...`);
  const books = await fetchAllBooksFromSanity({ projectId, dataset });
  console.log(`Fetched ${books.length} book(s) from Sanity.`);

  const docs = [];
  const skipped = [];
  for (const book of books) {
    const doc = bookToTypesenseDoc(book);
    if (doc) docs.push(doc);
    else skipped.push(book._id);
  }
  if (docs.length === 0) {
    throw new Error('No books to index (Sanity returned none with a slug). Leaving the live index as it is.');
  }

  const fresh = `${BOOKS_COLLECTION_PREFIX}${Date.now()}`;
  console.log(`Creating collection "${fresh}"...`);
  await client.collections().create(booksSchema(fresh));

  let results;
  try {
    results = await client.collections(fresh).documents().import(docs, { action: 'create' });
  } catch (err) {
    // The client throws when some documents fail; it still carries the results.
    results = err?.importResults;
    if (!results) {
      await client
        .collections(fresh)
        .delete()
        .catch(() => undefined);
      throw err;
    }
  }
  const failures = results.filter((r) => r.success === false);
  const synced = results.length - failures.length;
  if (failures.length > 0) {
    console.error(`${failures.length} document(s) failed to import:`);
    failures.slice(0, 20).forEach((f, i) => console.error(`  [${i}] ${JSON.stringify(f)}`));
  }
  if (synced === 0) {
    await client
      .collections(fresh)
      .delete()
      .catch(() => undefined);
    throw new Error('Nothing imported. Leaving the live index as it is.');
  }

  // Before the first alias: a real collection literally named `books`
  // (from before M4) would block the name, so it goes first.
  const previous = await currentTarget(client);
  if (!previous) {
    try {
      await client.collections(BOOKS_ALIAS).retrieve();
      console.log(`Removing the old collection named "${BOOKS_ALIAS}" so the alias can take its name...`);
      await client.collections(BOOKS_ALIAS).delete();
    } catch (err) {
      if (!notFound(err)) throw err;
    }
  }

  // The switch: one step, so searches go from the old index to the new.
  await client.aliases().upsert(BOOKS_ALIAS, { collection_name: fresh });
  console.log(`Alias "${BOOKS_ALIAS}" now points at "${fresh}" (was ${previous ? `"${previous}"` : 'nothing'}).`);

  // Drop every other books_ collection: the one just replaced, and any left
  // over from a rebuild that stopped halfway.
  const all = await client.collections().retrieve();
  const old = all.map((c) => c.name).filter((name) => name.startsWith(BOOKS_COLLECTION_PREFIX) && name !== fresh);
  for (const name of old) {
    await client
      .collections(name)
      .delete()
      .catch((err) => console.error(`Couldn't drop "${name}":`, err?.message));
  }
  if (old.length) console.log(`Dropped ${old.length} old collection(s): ${old.join(', ')}.`);

  console.log(`Sync summary: ${synced} indexed, ${failures.length} failed, ${skipped.length} skipped (no slug).`);
  return { synced, failed: failures.length, skipped: skipped.length };
}

/**
 * Upsert a single book through the alias (the manual counterpart of the
 * webhook, which does the same with lib/typesense/transform.ts).
 */
export async function upsertOneBook(book) {
  const client = getTypesenseClient();
  const doc = bookToTypesenseDoc(book);
  if (!doc) {
    console.warn(`Skipping book ${book._id}: no slug.`);
    return { skipped: true };
  }
  await client.collections(BOOKS_ALIAS).documents().upsert(doc);
  return { skipped: false };
}

/** Delete a single book from the index, through the alias. */
export async function deleteOneBook(id) {
  const client = getTypesenseClient();
  try {
    await client.collections(BOOKS_ALIAS).documents(id).delete();
  } catch (err) {
    if (!notFound(err)) throw err;
  }
}
