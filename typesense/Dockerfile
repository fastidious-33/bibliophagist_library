# Bibliophagist Library Typesense image — self-hosted search index, no persistent disk.
#
# Why this exists: The free hosting tier (Northflank) has no persistent volume here,
# so a plain `typesense/typesense` container loses its whole index on every
# spin-down/restart. Instead of paying for a disk, we treat Sanity as the
# real source of truth and rebuild the index from scratch every time this
# container boots (see docker-entrypoint.sh). That means every cold start
# is a little slower (has to re-fetch + re-index all books first), but
# nothing is ever actually lost — Sanity always has the real data.
#
# Build context for this Dockerfile should be the REPO ROOT (not this
# folder), since it needs scripts/typesense/ from the main app. On Northflank:
#   - Build context: / (repo root)
#   - Dockerfile Path: typesense/Dockerfile

# Typesense 30.2, the newest stable release (checked 2026-12-07; 31 was
# still release candidates). The index is rebuilt on every boot, so moving
# versions has no data to migrate.
FROM typesense/typesense:30.2

# The base image is Ubuntu with just the typesense-server binary at
# /opt/typesense-server (no package manager conveniences pre-installed) —
# so we install Node.js ourselves to run the sync script. Node 24 (LTS):
# the sync reads the site's genre families and series tidying straight
# from TypeScript, which needs Node 22.18 or newer.
RUN apt-get update && \
    apt-get install -y --no-install-recommends curl ca-certificates gnupg && \
    curl -fsSL https://deb.nodesource.com/setup_24.x | bash - && \
    apt-get install -y --no-install-recommends nodejs && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY scripts/typesense/package.json ./scripts/typesense/package.json
RUN cd scripts/typesense && npm install --omit=dev

COPY scripts/typesense ./scripts/typesense
# The two site files the sync reads (scripts/typesense/transform.mjs), at
# the same paths relative to the script as in the repo. The package.json
# tells Node they're ES modules.
COPY lib/genres/families.ts ./lib/genres/families.ts
COPY lib/search/catalog-facets.ts ./lib/search/catalog-facets.ts
RUN echo '{"type":"module"}' > ./lib/package.json
COPY typesense/docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh

# Ephemeral — NOT a mounted volume. Wiped on every restart, which is the
# whole point: the entrypoint script rebuilds it from Sanity every boot.
ENV TYPESENSE_DATA_DIR=/data
ENV TYPESENSE_INTERNAL_PORT=8108

EXPOSE 8108
STOPSIGNAL SIGINT

ENTRYPOINT ["/docker-entrypoint.sh"]
