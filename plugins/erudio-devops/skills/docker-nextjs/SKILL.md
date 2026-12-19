---
name: docker-nextjs
description: Dockerizing a Next.js application in the erudio style — 2-stage build (heavy builder stage, lean alpine runner copying the standalone output), docker-compose.yml, and the next.config.ts output:'standalone' setting the Dockerfile depends on.
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md) and [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md) for the underlying concepts and conventions this skill builds on.

# Dockerizing Next.js — erudio style

---

## Prerequisite — `output: 'standalone'`

The Dockerfile below only works if `next.config.ts` builds in standalone mode — it's what produces the self-contained `server.js` the runner stage copies:

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
};

export default nextConfig;
```
If the project also supports a static-export build mode, `output: 'standalone'` only applies to the server-build branch — a static export has no `server.js` to containerize this way (it's just static files, served by any web server or CDN, not a Node process).

---

## Dockerfile — 2-stage build

A heavy builder stage, a minimal `alpine` runner stage that only copies the standalone output:

```dockerfile
# Stage 1: builder
FROM node:24-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build:server

# Stage 2: runner — lean production image, only what's needed to run
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=<PORT>

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE <PORT>
CMD ["node", "server.js"]
```

`COPY package*.json` + `npm install` before `COPY . .` — same dependency-layer-caching principle as any other stack (see `docker-fundamentals`). `NEXT_TELEMETRY_DISABLED=1` — opts the container out of Next.js's anonymous usage telemetry, standard practice for CI/production images.

---

## docker-compose.yml

```yaml
services:
  web:
    build: .
    ports:
      - '<PORT>:<PORT>'
    env_file:
      - .env
```
No database service here by default — a frontend talks to a backend API over HTTP (`NEXT_PUBLIC_API_URL`), it doesn't own a database connection the way a backend service does. If the backend is also containerized in the same stack, add it as a sibling service and point `NEXT_PUBLIC_API_URL` at its service name, following the same networking convention as any other multi-service compose file.

---

## Key rules

- `output: 'standalone'` in `next.config.ts` is a hard prerequisite — without it there's no `server.js` for the runner stage to copy.
- Two stages only — no `publish` stage like the .NET pattern, since `next build` in standalone mode already produces a directly-runnable output.
- `node:24-alpine` for both stages — the builder needs the full Node toolchain to run `npm install`/`next build`; the runner only needs the Node runtime to execute `server.js`.
- `NEXT_TELEMETRY_DISABLED=1` always in the runner stage.
- A static-export build (`output: 'export'`) is not dockerized this way — it produces static files for a static host/CDN, not a Node process to containerize.

---

## Next step (offer it, don't force it)

Once the image builds and the stack comes up (the `container-check` skill verifies that for real), the usual next steps are:

1. **A pipeline that builds and pushes this image on every commit** — the `erudio-cicd` plugin (`ci-github-actions`, `ci-azure-pipelines`, `ci-gitlab`, …), if you have it.
2. **Somewhere to run it** — the `erudio-infra` plugin plans the cloud infrastructure (registry, compute, database, secrets) and hands the pipeline the names it needs. It can also come *before* the pipeline.

Mention only the plugins visible in the session; if one isn't installed, say it exists as a separate plugin and what it would give. Offer, in one sentence, and let the developer choose.
