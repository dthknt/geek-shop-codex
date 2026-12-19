---
name: docker-go-gin
description: Dockerizing a Go/Gin API in the erudio style — a two-stage Dockerfile (a golang build stage with BuildKit cache mounts producing a static, CGO-free binary; a distroless nonroot runtime with no shell and no curl), the binary's own healthcheck subcommand as the container HEALTHCHECK, and a docker-compose.yml with a one-shot golang-migrate service gating the api behind service_completed_successfully.
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md) and [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md) for the underlying concepts and conventions this skill builds on.

# Dockerizing Go/Gin — erudio style

Go is where the image gets **smallest** of every stack in this plugin: `CGO_ENABLED=0` produces a fully static binary, so the runtime stage needs no interpreter, no JVM, no `node_modules` — just the binary and CA certificates, on a base image with no shell and no package manager at all.

---

## Two-stage Dockerfile: build with the toolchain, run with only the binary

```dockerfile
FROM golang:1.27 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY . .
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o /out/api ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/api /api
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=6 CMD ["/api", "healthcheck"]
ENTRYPOINT ["/api"]
```
- **Two stages.** `golang:1.27` (match the version `go.mod` declares) compiles; `gcr.io/distroless/static-debian12:nonroot` runs. The final image contains the binary and CA certificates and nothing else — no shell, no `curl`, no package manager — and runs as the unprivileged `nonroot` user (uid 65532).
- **`CGO_ENABLED=0`** is what makes `static` distroless usable at all (no libc dependency). `-trimpath` strips local file paths (reproducible builds, no leaked build-machine layout); `-ldflags "-s -w"` strips symbol/debug tables for a smaller binary.
- **`go.mod`/`go.sum` copied and `go mod download` run *before* `COPY . .`**, both `RUN`s under BuildKit cache mounts (`--mount=type=cache`) — an application-code-only change rebuilds the last layer against a warm module/build cache instead of re-downloading every dependency.
- Any generated code (an ORM/query-generator's output, an OpenAPI-generated `docs/`) is expected to already be **committed** in a project following the erudio Go conventions — the image build needs no code-generation step and no network beyond the module download.
- Never `COPY .env` or bake a secret into `ENV`/`ARG` — the process reads its configuration from the environment at start.

### The `HEALTHCHECK` is the binary itself

A distroless image has no shell, `curl` or `wget` to run a probe with, so the binary needs a tiny built-in subcommand:

```go
func main() {
    if len(os.Args) > 1 && os.Args[1] == "healthcheck" {
        os.Exit(healthcheck())
    }
    if err := run(); err != nil {
        slog.Error("application stopped", "error", err)
        os.Exit(1)
    }
}

// healthcheck is what the container's HEALTHCHECK runs (liveness only): the image has no shell and no curl.
func healthcheck() int {
    address := os.Getenv("HTTP_ADDR")
    if address == "" {
        address = ":8080"
    }
    _, port, err := net.SplitHostPort(address)
    if err != nil {
        return 1
    }
    ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
    defer cancel()
    request, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://127.0.0.1:"+port+"/healthz", nil)
    if err != nil {
        return 1
    }
    response, err := http.DefaultClient.Do(request)
    if err != nil {
        return 1
    }
    defer func() { _ = response.Body.Close() }()
    if response.StatusCode != http.StatusOK {
        return 1
    }
    return 0
}
```
The `HEALTHCHECK` calls **`/healthz` (liveness), never `/readyz`** — a database outage must not make Docker mark the container unhealthy and have an orchestrator restart it; a restarting API does not fix an unreachable database, it only adds churn. The port is read from the same `HTTP_ADDR` variable the server itself binds to, so the two cannot disagree.

`.dockerignore`:
```
.git
.github
.idea
.vscode
bin
*.md
docker-compose.yml
```
Keeps the build context small; do **not** ignore `go.mod`, `go.sum`, `migrations/` or the application source — the build needs them.

---

## `docker-compose.yml`: database, one-shot migration, api

```yaml
services:
  db:
    image: mysql:9.7
    restart: always
    environment:
      TZ: America/Sao_Paulo
      MYSQL_ROOT_PASSWORD: admin123
      MYSQL_USER: docker
      MYSQL_PASSWORD: admin123
      MYSQL_DATABASE: my-app
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1", "-uroot", "-padmin123"]
      interval: 5s
      timeout: 5s
      retries: 20
    networks:
      - erudio-network

  migrate:
    image: migrate/migrate:v4.20.1
    command:
      - "-path=/migrations"
      - "-database=mysql://docker:admin123@tcp(db:3306)/my-app?multiStatements=true"
      - "up"
    volumes:
      - ./migrations:/migrations:ro
    depends_on:
      db: { condition: service_healthy }
    networks:
      - erudio-network

  api:
    build: { context: ., dockerfile: Dockerfile }
    image: leandrocgsi/my-go-app:latest
    restart: always
    environment:
      TZ: America/Sao_Paulo
      DATABASE_URL: docker:admin123@tcp(db:3306)/my-app?parseTime=true&loc=UTC&charset=utf8mb4
      JWT_SECRET_KEY: ${JWT_SECRET_KEY:-local-only-secret-change-me-at-least-32-bytes}
    ports: ["8080:8080"]
    depends_on:
      migrate: { condition: service_completed_successfully }
    networks:
      - erudio-network

networks:
  erudio-network:
    name: erudio-network
    driver: bridge
```
- **`migrate` is its own one-shot service** (the official `migrate/migrate` image), running `up` once and exiting — not the application migrating itself at startup. `api` `depends_on` it with **`service_completed_successfully`**, so the schema is applied exactly once, before any API instance starts, never racing more than one replica. It carries `multiStatements=true` on its own DSN; the API's DSN does **not** need that flag.
- **`migrate` has no `restart:`** (defaults to `"no"`) — a one-shot job should exit, not be endlessly restarted, same as this plugin's ASP.NET `db-init` and FastAPI `migrate` services.
- **`db` and `api` get `restart: always`, `TZ: America/Sao_Paulo`, and the shared `erudio-network`** — the same conventions every other stack in this plugin uses.
- **`mysqladmin ping -h 127.0.0.1` as `root`** for the healthcheck — the app-facing `docker` user does not exist as a grantee until `MYSQL_USER`/`MYSQL_PASSWORD` finish applying on first boot, and pinging as `root` (always present) avoids failing during that narrow startup window.
- If the project stores uploaded files on disk rather than object storage or a database column, add the directory-ownership handling and named volume the language plugin's own `file-upload-download` skill describes — this compose file only covers the database and the API.

---

## Kubernetes health checks — already there, no extra work

Unlike a stock FastAPI project (see `docker-python-fastapi`), a Go project built with this plugin's conventions already exposes `/healthz` and `/readyz` with no framework to add:

```yaml
livenessProbe:
  httpGet: { port: 8080, path: /healthz }
readinessProbe:
  httpGet: { port: 8080, path: /readyz }
```
`/healthz` never touches the database (matching the container's own `HEALTHCHECK` above); `/readyz` does, and is what should gate traffic — see `kubernetes-fundamentals` for the rest of the manifest. Because `migrate` already gates the API at the Compose level, a slow first start is less of a concern than in a stack that migrates on the application's own startup — but a `startupProbe` is still worth adding if the database itself is slow to come up.

---

## Key rules

- Two stages: `golang` builds a static binary (`CGO_ENABLED=0`, `-trimpath`, `-ldflags "-s -w"`, BuildKit cache mounts), `distroless/static:nonroot` runs it — no shell, no `curl`, unprivileged.
- The image's `HEALTHCHECK` is the binary's own `healthcheck` subcommand hitting `/healthz` (liveness) on loopback — never `/readyz`, and never a bolted-on `curl` (the base image has none).
- Migrations are a one-shot `migrate/migrate` service that `api` waits on with `service_completed_successfully`; `multiStatements=true` only on its own DSN.
- `restart: always`, `TZ: America/Sao_Paulo`, and the shared `erudio-network` on every long-running service; the one-shot `migrate` service has no `restart:`.
- Pin every image tag (`mysql:9.7`, `migrate/migrate:v4.20.1`) — never `latest` for infrastructure.
- Kubernetes probes need no extra registration — `/healthz` and `/readyz` already exist; point `livenessProbe` at the first and `readinessProbe` at the second.

---

## Next step (offer it, don't force it)

Once the image builds and the stack comes up (the `container-check` skill verifies that for real), the usual next steps are:

1. **A pipeline that builds and pushes this image on every commit** — the `erudio-cicd` plugin (`ci-github-actions`, `ci-azure-pipelines`, `ci-gitlab`, …), if you have it.
2. **Somewhere to run it** — the `erudio-infra` plugin plans the cloud infrastructure (registry, compute, database, secrets) and hands the pipeline the names it needs. It can also come *before* the pipeline.

Mention only the plugins visible in the session; if one isn't installed, say it exists as a separate plugin and what it would give. Offer, in one sentence, and let the developer choose.
