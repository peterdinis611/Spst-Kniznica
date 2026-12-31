# syntax=docker/dockerfile:1
# Next.js BFF for compose profile `app`.
# Build from repo root:
#   docker build -f deploy/docker/web.Dockerfile .

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY web/package.json web/package-lock.json web/.npmrc ./
RUN npm ci

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY web/ ./

ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ARG NEXT_PUBLIC_API_URL=http://127.0.0.1:5200
ARG NEXT_PUBLIC_CATALOG_DIRECT=0
ARG NEXT_PUBLIC_AZURE_CLIENT_ID=
ARG NEXT_PUBLIC_AZURE_TENANT_ID=
ARG NEXT_PUBLIC_AZURE_AUTHORITY=
ARG NEXT_PUBLIC_AZURE_API_SCOPE=
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=
ARG NEXT_PUBLIC_LIBRARY_ADDRESS="Stredná priemyselná škola technická, Bardejov"
ARG NEXT_PUBLIC_LIBRARY_GEOCODE_QUERY="Stredná priemyselná škola technická Bardejov"

ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_CATALOG_DIRECT=$NEXT_PUBLIC_CATALOG_DIRECT \
    NEXT_PUBLIC_AZURE_CLIENT_ID=$NEXT_PUBLIC_AZURE_CLIENT_ID \
    NEXT_PUBLIC_AZURE_TENANT_ID=$NEXT_PUBLIC_AZURE_TENANT_ID \
    NEXT_PUBLIC_AZURE_AUTHORITY=$NEXT_PUBLIC_AZURE_AUTHORITY \
    NEXT_PUBLIC_AZURE_API_SCOPE=$NEXT_PUBLIC_AZURE_API_SCOPE \
    NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY \
    NEXT_PUBLIC_LIBRARY_ADDRESS=$NEXT_PUBLIC_LIBRARY_ADDRESS \
    NEXT_PUBLIC_LIBRARY_GEOCODE_QUERY=$NEXT_PUBLIC_LIBRARY_GEOCODE_QUERY \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production \
    SPST_DOCKER_WEB=1

RUN npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 spst \
    && useradd --system --uid 1001 --gid spst --home /app --shell /usr/sbin/nologin spst

COPY --from=build --chown=spst:spst /app/public ./public
COPY --from=build --chown=spst:spst /app/.next/standalone ./
COPY --from=build --chown=spst:spst /app/.next/static ./.next/static

USER spst
EXPOSE 3000

CMD ["node", "server.js"]
