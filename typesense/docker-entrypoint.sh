#!/bin/sh
set -e

echo "Starting Typesense (data dir: $TYPESENSE_DATA_DIR, ephemeral — not a persistent volume)..."
mkdir -p "$TYPESENSE_DATA_DIR"

/opt/typesense-server \
  --data-dir "$TYPESENSE_DATA_DIR" \
  --api-key="$TYPESENSE_API_KEY" \
  --listen-port "$TYPESENSE_INTERNAL_PORT" &
TYPESENSE_PID=$!

# Wait for Typesense to accept connections before we try to index into it.
echo "Waiting for Typesense to become healthy..."
until curl -sf "http://localhost:${TYPESENSE_INTERNAL_PORT}/health" > /dev/null 2>&1; do
  sleep 1
done
echo "Typesense is up."

# The search-only key (M4 T1). Typesense keeps keys on its disk, and this
# disk is wiped on every restart, so the key is recreated on every boot
# with the SAME fixed value (TYPESENSE_SEARCH_KEY, also set in Vercel), so
# the site's key keeps working. It may only search, and only the books
# alias and the collections behind it ("books.*" covers both names).
if [ -n "$TYPESENSE_SEARCH_KEY" ]; then
  echo "Creating the search-only key..."
  if curl -sf -X POST "http://localhost:${TYPESENSE_INTERNAL_PORT}/keys" \
      -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
      -H "Content-Type: application/json" \
      -d "{\"description\":\"Search-only key for the website (recreated on every boot)\",\"actions\":[\"documents:search\"],\"collections\":[\"books.*\"],\"value\":\"${TYPESENSE_SEARCH_KEY}\"}" \
      > /dev/null; then
    echo "Search-only key ready."
  else
    echo "WARNING: couldn't create the search-only key. The site's searches will fall back to Sanity."
  fi
else
  echo "WARNING: TYPESENSE_SEARCH_KEY isn't set, so there's no search-only key. The site's searches will fall back to Sanity."
fi

# Rebuild the index from Sanity into a fresh collection and point the
# `books` alias at it (scripts/typesense/sync-core.mjs). This is what
# replaces persistent disk — every boot starts empty and repopulates from
# the real source of truth. If this fails, we deliberately do NOT exit:
# Typesense stays up rather than crash-looping over a transient
# Sanity/network hiccup, and the site falls back to Sanity meanwhile.
echo "Running full sync from Sanity..."
if node /app/scripts/typesense/sync-typesense-container.mjs; then
  echo "Sync complete — index is populated."
else
  echo "WARNING: sync failed. Typesense is running but the index may be empty or stale."
  echo "It will retry on the next restart, or you can run npm run sync:typesense by hand."
fi

# Hand off to Typesense as the foreground process so Northflank's process
# supervision (restarts, signal handling) targets the right PID.
wait "$TYPESENSE_PID"
