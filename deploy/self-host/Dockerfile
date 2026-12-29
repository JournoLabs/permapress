# The Reader as its owner runs it. Build from the repository root:
#   docker build -f deploy/self-host/Dockerfile --build-arg VERSION=1.2.3 --build-arg COMMIT=abc1234 .

FROM oven/bun:1.4.5-slim AS build
WORKDIR /app
COPY . .
# No install scripts: one package has no arm64 Linux build and fails to compile, and the Reader
# needs none of them.
RUN bun install --frozen-lockfile --ignore-scripts

ARG VERSION=dev
ARG COMMIT=dev
RUN cd apps/reader && \
    ASTRO_TELEMETRY_DISABLED=1 READER_ADAPTER=node READER_VERSION="$VERSION" READER_COMMIT="$COMMIT" \
    bun run build

# `node_modules` is links into `node_modules/.bun`, which tar keeps as links.
RUN bun apps/reader/trace.mjs > /tmp/files && \
    mkdir /out && \
    tar -cf /tmp/files.tar -T /tmp/files && \
    tar -xf /tmp/files.tar -C /out

# Node 22, as Vercel runs it.
FROM node:22-slim
ARG VERSION=dev
ARG COMMIT=dev
LABEL org.opencontainers.image.source="https://github.com/JournoLabs/permapress" \
      org.opencontainers.image.version="$VERSION" \
      org.opencontainers.image.revision="$COMMIT" \
      org.opencontainers.image.licenses="MIT"

ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 CACHE_DIR=/cache SITE_BRANDING_DIR=/branding

WORKDIR /app
COPY --from=build /out ./
COPY LICENSE ./
# A new volume mounted on /cache takes this owner.
RUN mkdir /cache /branding && chown node:node /cache

USER 1000:1000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --start-interval=1s \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/health`, { signal: AbortSignal.timeout(5000) }).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/reader/server.mjs"]
