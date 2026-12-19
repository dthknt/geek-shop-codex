---
name: docker-nodejs-react
description: Dockerizing a Node.js (Express + Knex) API and a React SPA in the erudio style — single-stage Dockerfiles for both services, Knex migrations as the equivalent of Flyway/Evolve for this stack, and a wait-for.sh + startup.sh readiness pattern that solves depends_on's "started, not ready" limitation. Also covers the production-hardened nginx-based frontend alternative.
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md) and [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md) for the underlying concepts and conventions this skill builds on.

# Dockerizing Node.js + React — erudio style

Two separate images, one per service — the backend API and the frontend SPA are independently built, versioned, and deployed. This is the classic teaching pattern: both Dockerfiles are single-stage, and the frontend container runs the React dev server directly (`npm start`) rather than a production build served by a web server. It's the fastest way to get both services containerized and talking to each other, and it's what every recipe below assumes — see [Production alternative: build + nginx](#production-alternative-build--nginx) at the end for the hardened version once that trade-off matters.

---

## Backend — Node.js / Express

```dockerfile
FROM node:{version}-alpine
WORKDIR /app

RUN apk add --no-cache netcat-openbsd

COPY ["package.json", "package-lock.json", "wait-for.sh", "startup.sh", "./"]
RUN chmod +x ./wait-for.sh ./startup.sh \
    && npm ci --omit=dev

COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```
`netcat-openbsd` — installed for `wait-for.sh` (below), which polls a `host:port` with `nc` before letting the app start. `COPY [package files + scripts]` before `COPY . .` — same dependency-layer-caching principle as any other stack: this layer only rebuilds when the manifest or these two scripts change, not on every source edit. `chmod +x` on both scripts at build time — a script copied from a `git clone` on a different OS may not have kept its executable bit.

---

## Database migrations — Knex

**Knex** is this stack's query-builder-with-migrations tool — the Node/Express equivalent of Flyway (Spring Boot) or Evolve (ASP.NET). Config lives in `knexfile.js`, one block per environment:

```js
// knexfile.js
module.exports = {
  development: {
    client: 'mysql2',
    connection: {
      host: 'db',
      port: 3306,
      database: 'my_app',
      user: 'docker',
      password: 'docker',
    },
    migrations: {
      directory: './src/database/migrations',
    },
    useNullAsDefault: true,
  },
};
```
`client: 'mysql2'` — matches the `mysql2` npm package as the driver; swap both together for a different database (`pg` package + `client: 'postgresql'`, etc.). Migrations run via `npx knex migrate:latest` — never `docker exec`-ed in ad hoc after the container starts; always as a real step in the container's own startup sequence (see `startup.sh` below), so a fresh environment migrates itself automatically.

---

## Readiness pattern — `wait-for.sh` + `startup.sh`

`depends_on` (see `docker-compose-fundamentals`) only waits for the database **container to start**, not for MySQL itself to be ready to accept connections — which can take several seconds longer. Fix it with a small, well-known polling script instead of guessing a fixed `sleep`:

```sh
# wait-for.sh — polls host:port until reachable, then execs the given command.
# Widely used community script (originally https://github.com/eficode/wait-for).
#!/bin/sh
TIMEOUT=15
HOST=$(printf "%s\n" "$1" | cut -d : -f 1)
PORT=$(printf "%s\n" "$1" | cut -d : -f 2)
shift

for i in $(seq "$TIMEOUT"); do
  nc -z "$HOST" "$PORT" > /dev/null 2>&1 && exec "$@"
  sleep 1
done
echo "Operation timed out" >&2
exit 1
```
```sh
# startup.sh — runs migrations, then starts the app. Only reached once
# wait-for.sh confirms the database is actually accepting connections.
#!/bin/sh
npx knex migrate:latest
npm start
```
Wired together in the Compose command, not the Dockerfile — keeps the image itself reusable for other environments that don't need this exact wait chain:

```yaml
backend:
  command: ./wait-for.sh db:3306 -- ./startup.sh
```
`--` — everything after it is the command `wait-for.sh` `exec`s once the port opens. The chain is: **wait for the port → run migrations → start the app** — each step only begins once the previous one actually succeeded, not just "probably enough time has passed."

---

## Frontend — React SPA (classic pattern)

```dockerfile
FROM node:{version}-alpine
WORKDIR /app

COPY ["package.json", "package-lock.json", "./"]
RUN npm ci --omit=dev

COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```
This runs Create React App's own dev server inside the container — simplest possible frontend container, no build step, no separate web server to configure. The trade-off (a dev server is not what you'd want serving real production traffic) is deliberate at this stage — see the production alternative below for when that starts to matter.

---

## docker-compose.yml — backend + frontend + database

```yaml
services:
  db:
    image: mysql:{version}
    command: mysqld --default-authentication-plugin=mysql_native_password
    restart: always
    environment:
      TZ: America/Sao_Paulo
      MYSQL_ROOT_PASSWORD: docker
      MYSQL_USER: docker
      MYSQL_PASSWORD: docker
      MYSQL_DATABASE: my_app
    ports:
      - "3308:3306"
    networks:
      - erudio-network

  backend:
    image: leandrocgsi/my-app-backend:latest
    build:
      context: ./backend
      dockerfile: Dockerfile
    restart: always
    environment:
      TZ: America/Sao_Paulo
    ports:
      - "5000:5000"
    command: ./wait-for.sh db:3306 -- ./startup.sh
    depends_on:
      - db
    networks:
      - erudio-network

  frontend:
    image: leandrocgsi/my-app-frontend:latest
    build:
      context: ./frontend
      dockerfile: Dockerfile
    restart: always
    environment:
      TZ: America/Sao_Paulo
    ports:
      - "3000:3000"
    depends_on:
      - backend
    networks:
      - erudio-network

networks:
  erudio-network:
    name: erudio-network
    driver: bridge
```
Same `erudio-network`/`TZ`/MySQL-port-remapping conventions as every other stack in this plugin — this stack's database layer is MySQL, same as `docker-spring-boot`, not a Node-specific default.

---

## Production alternative: build + nginx

When the dev-server-in-a-container trade-off stops being acceptable (real deployment, not local teaching), replace the frontend Dockerfile with a 2-stage build that produces a static bundle and serves it with `nginx` instead of the dev server:

```dockerfile
FROM node:{version}-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```
```nginx
# nginx.conf — SPA fallback so client-side routes survive a direct refresh
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```
The API base URL is baked into the JS bundle **at build time** with this approach (`REACT_APP_API_URL` is read by the build tool, not by a runtime Node process — there isn't one anymore). If that URL needs to change per environment without a rebuild, pass it via `--build-arg` or fetch it from a small runtime `config.json` instead of hardcoding it into the build.

---

## Key rules

- Backend and frontend are two separate images — never bundle a React app and an Express server into one Dockerfile.
- `npm ci`, never `npm install`, in every Dockerfile — reproducible, and faster on a committed lockfile.
- Knex migrations run as part of the container's startup sequence (`startup.sh`), never applied manually via `docker exec` after the fact.
- `depends_on` only waits for a container to *start* — pair it with `wait-for.sh` (or equivalent polling) whenever the dependency needs a few seconds to actually become ready, especially a database.
- The `wait-for.sh` → `startup.sh` chain lives in the Compose `command:`, not baked into the Dockerfile — keeps the image reusable outside this exact orchestration.
- The classic frontend pattern (dev server in the container) is fine for teaching/local — swap to the build+nginx pattern before anything resembling production traffic.
- Database layer for this stack is MySQL (via Knex + `mysql2`), same engine as `docker-spring-boot` — same network/TZ/port-remap conventions apply.

---

## Next step (offer it, don't force it)

Once the image builds and the stack comes up (the `container-check` skill verifies that for real), the usual next steps are:

1. **A pipeline that builds and pushes this image on every commit** — the `erudio-cicd` plugin (`ci-github-actions`, `ci-azure-pipelines`, `ci-gitlab`, …), if you have it.
2. **Somewhere to run it** — the `erudio-infra` plugin plans the cloud infrastructure (registry, compute, database, secrets) and hands the pipeline the names it needs. It can also come *before* the pipeline.

Mention only the plugins visible in the session; if one isn't installed, say it exists as a separate plugin and what it would give. Offer, in one sentence, and let the developer choose.
