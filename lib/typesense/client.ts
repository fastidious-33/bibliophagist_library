import Typesense from 'typesense';

/**
 * Typesense clients (M4 T2), server-only. Neither key is ever NEXT_PUBLIC_.
 *
 * - The SEARCH client uses the search-only key (TYPESENSE_SEARCH_KEY), which
 *   can only search the books alias (the container recreates it on every
 *   boot). It gives up after about 1.5 seconds, with no retries, so a slow
 *   or sleeping Typesense falls back to the Sanity search quickly
 *   (lib/search/index.ts).
 * - The ADMIN client uses the admin key (TYPESENSE_API_KEY), only for
 *   writes: the Sanity webhook's single-book updates.
 *
 * Only Vercel production has these variables; previews and laptops use the
 * Sanity search, so they can never write to the live index.
 */
const { TYPESENSE_HOST, TYPESENSE_PORT, TYPESENSE_PROTOCOL, TYPESENSE_API_KEY, TYPESENSE_SEARCH_KEY } = process.env;

const node = {
  host: TYPESENSE_HOST ?? '',
  port: Number(TYPESENSE_PORT) || 443,
  protocol: TYPESENSE_PROTOCOL || 'https',
};

/** The catalog searches Typesense when it has a host and the search key. */
export const isTypesenseConfigured = Boolean(TYPESENSE_HOST && TYPESENSE_SEARCH_KEY);

/** The webhook writes to Typesense when it has a host and the admin key. */
export const isTypesenseAdminConfigured = Boolean(TYPESENSE_HOST && TYPESENSE_API_KEY);

/** How long a search may take before the Sanity search answers instead. */
export const SEARCH_TIMEOUT_MS = 1500;

export const typesenseSearchClient = isTypesenseConfigured
  ? new Typesense.Client({
      nodes: [node],
      apiKey: TYPESENSE_SEARCH_KEY!,
      connectionTimeoutSeconds: SEARCH_TIMEOUT_MS / 1000,
      numRetries: 0,
    })
  : null;

export const typesenseAdminClient = isTypesenseAdminConfigured
  ? new Typesense.Client({
      nodes: [node],
      apiKey: TYPESENSE_API_KEY!,
      connectionTimeoutSeconds: 10,
    })
  : null;

/** The alias every read and write uses (scripts/typesense/schema.mjs). */
export const BOOKS_COLLECTION_NAME = 'books';
