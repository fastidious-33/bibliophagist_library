#!/bin/sh
set -e

# The index lives on Railway's volume, mounted at $TYPESENSE_DATA_DIR (/data),
# so it lasts between sleeps and restarts. A full rebuild from Sanity (the
# real source of truth) runs about once a day; between rebuilds the site's
# Sanity webhook keeps the index current, one book per publish.
LAST_SYNC_FILE="$TYPESENSE_DATA_DIR/.last-full-sync"
REBUILD_EVERY_SECONDS=86400
TYPESENSE_URL="http://localhost:${TYPESENSE_INTERNAL_PORT}"

echo "Starting Typesense (data dir: $TYPESENSE_DATA_DIR, kept between boots)..."
mkdir -p "$TYPESENSE_DATA_DIR"

/opt/typesense-server \
  --data-dir "$TYPESENSE_DATA_DIR" \
  --api-key="$TYPESENSE_API_KEY" \
  --listen-port "$TYPESENSE_INTERNAL_PORT" &
TYPESENSE_PID=$!

# Pass a stop (Railway putting the service to sleep, or a redeploy) on to
# Typesense, so it shuts down cleanly and its data on the disk stays sound.
stop_typesense() {
  echo "Stopping Typesense..."
  kill -INT "$TYPESENSE_PID" 2>/dev/null || true
  wait "$TYPESENSE_PID" || true
  exit 0
}
trap stop_typesense INT TERM

# Wait for Typesense to accept connections (with a saved index, it loads it
# from the disk first).
echo "Waiting for Typesense to become healthy..."
until curl -sf "${TYPESENSE_URL}/health" > /dev/null 2>&1; do
  sleep 1
done
echo "Typesense is up."

# The search-only key (M4 T1), with the fixed value also set in Vercel.
node /app/scripts/typesense/ensure-search-key.mjs || true

# Rebuild the index from Sanity into a fresh collection and point the
# `books` alias at it (scripts/typesense/sync-core.mjs). Searches keep using
# the old collection until the switch. A failure is logged, not fatal:
# Typesense stays up with what it has, and the next check tries again.
full_rebuild() {
  # One rebuild at a time. The lock is in /tmp, not on the volume, so a
  # rebuild cut short by a stop can't leave it stuck.
  if ! mkdir /tmp/typesense-rebuild.lock 2> /dev/null; then
    echo "A rebuild is already running."
    return 0
  fi
  echo "Rebuilding the index from Sanity..."
  if node /app/scripts/typesense/sync-typesense-container.mjs; then
    date +%s > "$LAST_SYNC_FILE"
    echo "Sync complete — index is populated."
  else
    echo "WARNING: sync failed. Typesense is running with the index it had."
    echo "It will try again within the hour, or you can run npm run sync:typesense by hand."
  fi
  rmdir /tmp/typesense-rebuild.lock 2> /dev/null || true
}

# True when there's no record of a rebuild, or the last was over a day ago.
rebuild_is_due() {
  last=$(cat "$LAST_SYNC_FILE" 2> /dev/null || echo 0)
  case "$last" in
    '' | *[!0-9]*) last=0 ;;
  esac
  [ $(($(date +%s) - last)) -ge "$REBUILD_EVERY_SECONDS" ]
}

if curl -sf "${TYPESENSE_URL}/aliases/books" -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" > /dev/null 2>&1; then
  echo "Found the saved index."
  if rebuild_is_due; then
    echo "Last full rebuild was over a day ago: rebuilding in the background (searches use the saved index meanwhile)."
    full_rebuild &
  else
    echo "Last full rebuild was under a day ago: skipping it."
  fi
else
  echo "No saved index (first boot, or a new disk): building it now."
  full_rebuild
fi

# While awake, check hourly, so a service that stays up for days still
# rebuilds about once a day. (Usually the morning health check wakes the
# service and the rebuild above runs then.)
(
  while true; do
    sleep 3600
    if rebuild_is_due; then
      full_rebuild
    fi
  done
) &

# Typesense stays the process this script waits on; the trap above passes
# a stop on to it.
wait "$TYPESENSE_PID"
