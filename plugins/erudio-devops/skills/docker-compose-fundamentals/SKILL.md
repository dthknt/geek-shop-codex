---
name: docker-compose-fundamentals
description: Docker Compose fundamentals — services, named networks, volumes, environment variables, restart policies, dependency ordering, and the common CLI commands. Stack-agnostic; every stack-specific dockerization skill (docker-spring-boot, docker-aspnet, etc.) builds its actual compose files on top of these conventions.
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md) for the underlying image/container concepts.

# Docker Compose Fundamentals — erudio style

Docker Compose orchestrates **multiple containers as one unit**, described declaratively in a `docker-compose.yml` file, instead of chaining together a series of `docker run` commands by hand. Every service, its build/image, environment, ports, volumes and dependencies live in one file, versioned alongside the application.

---

## Anatomy of a `docker-compose.yml`

```yaml
services:
  app:
    build:
      context: .
      dockerfile: Dockerfile
    image: leandrocgsi/my-app:latest
    restart: always
    environment:
      TZ: America/Sao_Paulo
      DB_URL: jdbc:mysql://db:3306/my_db
    ports:
      - "8080:8080"
    depends_on:
      - db
    networks:
      - erudio-network

  db:
    image: mysql:9
    restart: always
    environment:
      MYSQL_ROOT_PASSWORD: admin123
    ports:
      - "3308:3306"
    networks:
      - erudio-network

networks:
  erudio-network:
    name: erudio-network
    driver: bridge
```

The top-level `version:` field is **omitted** — deprecated since Compose v2, no longer required or checked.

---

## Networks

Always declare an explicit **named bridge network** — never rely on the Compose-generated default network. Every service that needs to talk to another lists the same network. Inside it, services reach each other **by service name** as hostname (`db`, not `localhost` or an IP) — Compose runs an internal DNS resolver that maps service names to container IPs automatically.

```yaml
networks:
  erudio-network:
    name: erudio-network
    driver: bridge
```

---

## Volumes

Two kinds, used for different reasons:

- **Named volumes** — Docker-managed storage, declared in the top-level `volumes:` block, used for data that must survive container recreation (a database's data directory, a tool's persistent state):
  ```yaml
  services:
    portainer:
      volumes:
        - portainer_data:/data
  volumes:
    portainer_data:
  ```
- **Bind mounts** — a host path mapped directly into the container, used to share host files with a container (local dev credentials, certificates):
  ```yaml
  volumes:
    - ${APPDATA}/Microsoft/UserSecrets:/home/app/.microsoft/usersecrets:ro
  ```
  `:ro` — read-only; the container never writes back to that host path. Omit it only when the container genuinely needs to write there.

---

## Environment variables

Set directly under a service's `environment:` key (map form, preferred, shown above) or list form (`- KEY=value`) — both are equivalent; pick one style and stay consistent within a file. `TZ` (timezone) is set on every application and database service that has one, so logs and timestamps are consistent across the stack regardless of the host machine's timezone.

For values that shouldn't be committed (passwords, API keys), reference an `.env` file next to the compose file instead of hardcoding — Compose loads it automatically:

```yaml
environment:
  DB_PASSWORD: ${DB_PASSWORD}
```
```
# .env (never committed — add to .gitignore)
DB_PASSWORD=admin123
```

---

## Restart policies

```yaml
restart: always
```
Applied to every long-running service (application, database, infrastructure tools like Portainer) in a stack meant to stay up — a container that crashes gets restarted automatically. Omit it (or use `restart: "no"`, the default) only for genuinely one-off/throwaway services.

---

## `depends_on` — startup ordering, not readiness

```yaml
depends_on:
  - db
```
This only waits for the dependency's container to **start** — not for the application inside it (e.g. MySQL accepting connections) to actually be ready. A dependent service that needs the database at start-up (a Spring Boot app running Flyway, for example) fails fast while the database is still initializing and, with `restart: always`, crash-loops a few times before it works — client-library retry logic does **not** save it.

Make readiness explicit: give the dependency a **healthcheck** and depend on it being **healthy**:

```yaml
services:
  db:
    image: mysql:9
    environment:
      MYSQL_ROOT_PASSWORD: admin123
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1", "-uroot", "-padmin123"]
      interval: 5s
      timeout: 5s
      retries: 20

  app:
    build: .
    depends_on:
      db:
        condition: service_healthy
```
`condition: service_started` is the default (start order only); `service_healthy` waits for the healthcheck to pass; `service_completed_successfully` waits for a one-shot service (a database initializer) to exit with 0. Each database has its own healthcheck command — see `docker-spring-boot` for MySQL, MariaDB, PostgreSQL, SQL Server and Oracle.

---

## Common commands

```bash
docker compose up              # start all services, attached (logs in the terminal)
docker compose up -d           # start all services, detached
docker compose up --build      # rebuild images before starting
docker compose down            # stop and remove containers (keeps named volumes)
docker compose down -v         # stop and remove containers AND named volumes — full reset
docker compose ps              # list this stack's containers and their status
docker compose logs -f app     # follow logs for one service
docker compose build app       # rebuild one service's image without starting it
docker compose exec app sh     # shell into a running service (like docker exec, by service name)
docker compose restart app     # restart one service
```

`docker compose down -v` deletes named-volume data permanently — never run it against a stack with data you need, without a backup.

---

## Key rules

- Always declare an explicit named bridge network — never the implicit default.
- Services address each other by **service name**, never `localhost` or a hard-coded IP.
- Named volumes for data that must persist; bind mounts (usually `:ro`) for sharing host files into a container.
- `restart: always` on every long-running service in a stack meant to stay up.
- `depends_on` alone controls start order only — for a dependency the application needs at start-up, add a healthcheck and use `condition: service_healthy`; never assume it is *ready* the instant it starts.
- `version:` field omitted — deprecated in Compose v2+.
- Secrets and passwords via `.env` + variable substitution — never hardcoded directly in a committed `docker-compose.yml`.
- `down -v` is destructive to named-volume data — use deliberately, never as a routine command.
