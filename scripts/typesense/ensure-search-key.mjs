#!/usr/bin/env node
// Runs INSIDE the Typesense container at boot (typesense/docker-entrypoint.sh).
//
// Makes sure the website's search-only key exists with the value in
// TYPESENSE_SEARCH_KEY (the same value set in Vercel). Typesense keeps keys
// in its data dir. On Northflank that starts empty every boot, but if a
// disk is ever attached it would last between boots, and simply creating
// the key again would clash with the one already there. Instead:
// delete any earlier copy (found by its description), then create it fresh.
// That also makes a changed TYPESENSE_SEARCH_KEY take effect on the next boot.
//
// The key may only search, and only the `books` alias and the collections
// behind it ("books.*" covers both names).

import Typesense from 'typesense';

const DESCRIPTION = 'Search-only key for the website';

const { TYPESENSE_API_KEY, TYPESENSE_SEARCH_KEY, TYPESENSE_INTERNAL_PORT } = process.env;

if (!TYPESENSE_SEARCH_KEY) {
  console.log(
    "WARNING: TYPESENSE_SEARCH_KEY isn't set, so there's no search-only key. The site's searches will fall back to Sanity.",
  );
  process.exit(0);
}

const client = new Typesense.Client({
  nodes: [{ host: 'localhost', port: Number(TYPESENSE_INTERNAL_PORT) || 8108, protocol: 'http' }],
  apiKey: TYPESENSE_API_KEY,
  connectionTimeoutSeconds: 10,
});

try {
  const { keys } = await client.keys().retrieve();
  // startsWith also catches the older "(recreated on every boot)" description.
  for (const key of keys.filter((k) => k.description?.startsWith(DESCRIPTION))) {
    await client.keys(key.id).delete();
  }
  await client.keys().create({
    description: DESCRIPTION,
    actions: ['documents:search'],
    collections: ['books.*'],
    value: TYPESENSE_SEARCH_KEY,
  });
  console.log('Search-only key ready.');
} catch (err) {
  console.error("WARNING: couldn't set up the search-only key. The site's searches will fall back to Sanity.", err);
  process.exit(1);
}
