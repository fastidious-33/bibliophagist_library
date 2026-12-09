# Bibliophagist Library Typesense image — self-hosted search index, rebuilt from Sanity.
#
# Runs on Northflank's free Sandbox, as a second service in the TSBC
# project. Sanity is the real source of truth; this index is a copy the
# container can always rebuild (see docker-entrypoint.sh):
#   - with no disk (as now), every start begins empty and rebuilds from
#     Sanity, so a restart is a little slower but nothing is ever lost;
#   - with a disk mounted at /data, the index survives restarts and the
#     full rebuild runs about once a day, in the background.
#
# Build context for this Dockerfile should be the REPO ROOT (not this
# folder), since it needs scripts/typesense/ from the main app. On Northflank:
#   - Build context: / (repo root)
#   - Dockerfile location: /typesense/Dockerfile

# Typesense 30.2, the newest stable release (checked 2026-12-07; 31 was
# still release candidates). The index can always be rebuilt from
# Sanity, so moving versions has no data to migrate (with a disk, clear it
# if the new version can't read it).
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

# Where the index lives: temporary, unless a disk is mounted here. Either
# way the entrypoint rebuilds it from Sanity when it's missing or a day old.
ENV TYPESENSE_DATA_DIR=/data
ENV TYPESENSE_INTERNAL_PORT=8108

EXPOSE 8108
STOPSIGNAL SIGINT

ENTRYPOINT ["/docker-entrypoint.sh"]
