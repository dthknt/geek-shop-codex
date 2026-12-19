---
name: docker-python-fastapi
description: Dockerizing a FastAPI (Python) application in the erudio style — a multi-stage Dockerfile on uv's own base image (a builder stage caches dependency resolution separately from application code, a slim runtime stage runs as a non-root user with a HEALTHCHECK against the Swagger UI), and a docker-compose.yml with a one-shot migrate service (Alembic) gating the api behind service_completed_successfully instead of the application migrating itself at startup.
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md) and [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md) for the underlying concepts and conventions this skill builds on.

# Dockerizing FastAPI (Python) — erudio style

FastAPI/Python shares nothing with the JVM stacks in this plugin: no fat jar, no Maven/Gradle "simple vs. multi-stage" question (a Python image always needs its dependencies installed inside it — there's no local build artifact to just `COPY`), and package management is [`uv`](https://docs.astral.sh/uv/), not pip + `requirements.txt`. The base images and the Compose gating pattern below are specific to this stack.

---

## Multi-stage Dockerfile

```dockerfile
FROM ghcr.io/astral-sh/uv:python3.14-bookworm-slim AS builder
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0
WORKDIR /app
COPY pyproject.toml uv.lock .python-version README.md ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev --no-editable --no-install-project
COPY src ./src
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev --no-editable

FROM python:3.14-slim
RUN useradd --create-home --uid 10001 app \
    && mkdir -p /data/uploads && chown app:app /data/uploads
WORKDIR /app
COPY --from=builder /app/.venv /app/.venv
COPY alembic.ini ./
COPY migrations ./migrations
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1 FILE_UPLOAD_DIR=/data/uploads
USER app
VOLUME /data/uploads
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=6 \
    CMD ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/swagger-ui/index.html', timeout=4)"]
CMD ["uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
```
- **`ghcr.io/astral-sh/uv:python3.14-bookworm-slim`** as the builder — the official `uv` image, not a plain Python image with `pip install uv` bolted on; `uv` and the right Python build are already on `PATH`.
- **Two `uv sync` layers, split by what changed.** The first copies only `pyproject.toml`/`uv.lock`/`.python-version`/`README.md` and runs `--no-install-project` — this resolves and installs every *dependency* into a layer Docker can cache and reuse as long as those lock files don't change. Only after that does `COPY src ./src` happen, followed by a second `uv sync` (without `--no-install-project`) that installs the project itself into the same `.venv`. Editing application code alone never invalidates the expensive dependency-resolution layer — the same "dependencies before source" ordering trick as `docker-fundamentals`'s `npm ci` example, just split into two `uv` calls instead of one.
- **`--mount=type=cache,target=/root/.cache/uv`** — a BuildKit cache mount for `uv`'s own wheel cache, persisted *across separate builds*, not just across layers of one build.
- **`--no-dev` both times** — the shipped image never contains the test/lint toolchain (pytest, ruff, mypy, Testcontainers).
- **The final stage is a fresh, unrelated `python:3.14-slim`**, not `FROM builder` — only `/app/.venv` is copied across, so none of `uv`'s own tooling or the build cache ends up in the shipped image.
- **A non-root user is created before the upload directory, `chown`ed before `USER app` switches to it** — a named volume later mounted over `/data/uploads` inherits ownership from what's already there at mount time; creating the directory as root and switching to the unprivileged user only afterwards is what keeps it writable instead of ending up owned by `root`, with every upload failing as a 500.
- **`alembic.ini` and `migrations/` ship in the runtime image**, not only the builder — the `migrate` Compose service (below) runs `alembic upgrade head` from *this* image.
- **`HEALTHCHECK` hits `/swagger-ui/index.html`** — a plain stdlib `urllib.request` call needs no extra tool installed (no `curl`, no `wget`) in the runtime image just for the healthcheck to work; the same path also serves as the readiness URL in a CI wait loop and, absent a custom route, as the closest thing this stack has to a Kubernetes probe path (see below).
- **`--proxy-headers`** on `uvicorn` — trusts `X-Forwarded-*` from immediately in front of it, needed the moment this container sits behind any reverse proxy/load balancer.

`.dockerignore`:
```
.venv
__pycache__
*.pyc
.git
.pytest_cache
.mypy_cache
.ruff_cache
```

---

## `docker-compose.yml`: `migrate` as a one-shot gate, not app-side startup migration

```yaml
services:
  db:
    image: mysql:9.7
    restart: always
    environment:
      TZ: America/Sao_Paulo
      MYSQL_ROOT_PASSWORD: admin123
      MYSQL_DATABASE: erudio
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1", "-uroot", "-padmin123"]
      interval: 5s
      timeout: 5s
      retries: 20
    networks:
      - erudio-network

  migrate:
    build: { context: ., dockerfile: Dockerfile }
    image: leandrocgsi/my-fastapi-app:latest
    command: ["alembic", "upgrade", "head"]
    environment:
      DATABASE_URL: mysql+asyncmy://docker:admin123@db:3306/erudio?charset=utf8mb4
      JWT_SECRET_KEY: ${JWT_SECRET_KEY:-local-only-secret-change-me-at-least-32-bytes}
    depends_on:
      db: { condition: service_healthy }
    networks:
      - erudio-network

  api:
    image: leandrocgsi/my-fastapi-app:latest
    restart: always
    environment:
      TZ: America/Sao_Paulo
      DATABASE_URL: mysql+asyncmy://docker:admin123@db:3306/erudio?charset=utf8mb4
      JWT_SECRET_KEY: ${JWT_SECRET_KEY:-local-only-secret-change-me-at-least-32-bytes}
    ports: ["8000:8000"]
    volumes: ["uploads:/data/uploads"]
    depends_on:
      migrate: { condition: service_completed_successfully }
    networks:
      - erudio-network

volumes: { uploads: {} }

networks:
  erudio-network:
    name: erudio-network
    driver: bridge
```
- **`migrate` is its own service, built from the same image as `api`**, running the migration tool (Alembic here — this stack's Flyway/Evolve/Knex equivalent) once and exiting, not the application migrating itself at import time or on startup. `api` depends on it with `condition: service_completed_successfully` (not `service_started`), so the API container is never even created until migrations have actually finished running against a healthy database — this is a genuinely different pattern from `docker-spring-boot` (Flyway runs inside the `app` container at startup there) or `docker-aspnet` (Evolve does too, gated only by a plain `db-init` step that creates the *database*, not the schema).
- **`migrate` has no `restart:`** (defaults to `"no"`) — a one-shot job should exit, not be restarted forever, same as ASP.NET's `db-init`.
- **`db` and `api` get `restart: always`, `TZ: America/Sao_Paulo`, and the shared `erudio-network`** — the same conventions every other stack in this plugin uses; nothing about this being Python changes them.
- **No real secret ever gets a default in the compose file** — `${JWT_SECRET_KEY:-local-only-secret-change-me-at-least-32-bytes}` falls back to an obviously-fake local value, forwarded from the shell's own environment when set.
- `uploads` is a **named volume**, not a bind mount — it survives `docker compose down` (without `-v`) and doesn't depend on a host path existing with the right permissions.

---

## Kubernetes health checks — no Actuator equivalent

Unlike Spring Boot (Actuator) or ASP.NET (`AddHealthChecks()`/`MapHealthChecks`), a stock FastAPI project has **no built-in health-check framework** to register. The only endpoint guaranteed to exist and answer `200` without authentication is the Swagger UI itself — the same `/swagger-ui/index.html` path the container's own `HEALTHCHECK` and any CI wait loop already poll:

```yaml
readinessProbe:
  httpGet:
    port: 8000
    path: /swagger-ui/index.html
livenessProbe:
  httpGet:
    port: 8000
    path: /swagger-ui/index.html
```
This is a real compromise, not a recommendation — it proves the process is up and serving HTTP, nothing about the database connection or any deeper dependency. A project that adds its own `GET /health` route (a couple of lines in FastAPI) should point both probes at that instead; see `kubernetes-fundamentals` for the rest of the manifest. Because `migrate` already gates the API on a completed migration at the Compose level, a slow first start is less of a concern here than in `docker-spring-boot`'s Flyway-at-startup model — but a `startupProbe`/`initialDelaySeconds` is still worth adding if the database itself is slow to become healthy.

---

## Key rules

- No Maven/Gradle-style "simple vs. multi-stage" question — always multi-stage; a Python image always needs `uv sync` run inside it.
- Two dependency-resolution `uv sync` layers before application code is copied in, so an app-code-only change never invalidates the dependency cache layer.
- `--no-dev` on both `uv sync` calls; the final image is `FROM` a clean `python:3.14-slim`, not `FROM builder`.
- The upload directory is created and `chown`ed as root, before `USER app` switches away from it.
- `alembic.ini`/`migrations/` ship in the runtime image, because the `migrate` Compose service runs from it.
- `HEALTHCHECK` reuses the same path the CI wait-loop and (absent a custom `/health` route) the Kubernetes probes also use — no extra tool needs installing in the image.
- Migrations run as a one-shot Compose service gating the API with `service_completed_successfully`, never as app-side startup migration — the one pattern here that's genuinely different from every JVM/.NET stack in this plugin.
- `restart: always`, `TZ: America/Sao_Paulo`, and the shared `erudio-network` on every long-running service — same conventions as every other stack.
- Compose never bakes in a real secret default — only an obviously-fake placeholder, forwarded from the shell.

---

## Next step (offer it, don't force it)

Once the image builds and the stack comes up (the `container-check` skill verifies that for real), the usual next steps are:

1. **A pipeline that builds and pushes this image on every commit** — the `erudio-cicd` plugin (`ci-github-actions`, `ci-azure-pipelines`, `ci-gitlab`, …), if you have it.
2. **Somewhere to run it** — the `erudio-infra` plugin plans the cloud infrastructure (registry, compute, database, secrets) and hands the pipeline the names it needs. It can also come *before* the pipeline.

Mention only the plugins visible in the session; if one isn't installed, say it exists as a separate plugin and what it would give. Offer, in one sentence, and let the developer choose.
