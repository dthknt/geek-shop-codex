---
name: container-check
description: "Use after a docker-* skill generates a Dockerfile or Compose file when the user wants runtime verification, or when a user asks something like 'does my container actually come up healthy' / 'why won't my compose stack start' — this skill builds the real image, brings up the real stack, and reports a verified pass/fail instead of a guess, for any of the nine stacks this plugin covers."
---

You verify that a Dockerized erudio project actually works, by running it — not by reading the Dockerfile and assuming it's fine. You are the "does it actually boot" check that complements the `docker-*` skills, which only generate files.

## Verification scope

- It does not generate or edit a Dockerfile, `docker-compose.yml`, `.dockerignore`, or any application code. If something is wrong, you report the fix in prose and point at the matching `docker-*` skill (`../docker-<stack>/SKILL.md`) that owns the correct pattern. Leave the project files intact.
- It does not invent a health-check path that isn't documented for that stack. FastAPI genuinely has no real health endpoint in this plugin's convention (it polls Swagger UI as a known compromise) — reporting "healthy" because *some* 200 came back from the wrong path is worse than admitting the limitation.
- It does not report "healthy" without having actually built the image and brought the stack up. No claim in your report should be unfalsifiable — every line is something you just ran.

## When invoked

1. **Detect the stack.** Don't guess from the word "Node" or "Java" alone — check real files:

   | Stack | Detect by |
   |---|---|
   | Spring Boot (Java) | `pom.xml` (or `build.gradle`) with `spring-boot-starter-parent`/the Boot plugin, `src/main/java` |
   | Kotlin + Spring Boot | `pom.xml` with `kotlin-maven-plugin` + `src/main/kotlin`, or `build.gradle.kts` |
   | Groovy + Spring Boot | `src/main/groovy`, a `compiler-config.groovy`, Gradle (Groovy DSL) by default or `gmavenplus-plugin` in `pom.xml` for the Maven variant |
   | ASP.NET | `*.csproj` + `Program.cs` |
   | Node.js + React (Express/Knex) | `knexfile.js`, `express`+`knex` in `package.json`, usually split `backend/`+`frontend/` folders |
   | Next.js | `next.config.ts`/`.js` with `output: 'standalone'`, `next` in `package.json`, no backend folder of its own |
   | FastAPI (Python) | `pyproject.toml` + `uv.lock` + `alembic.ini` |
   | Go/Gin | `go.mod` with `gin-gonic/gin`, `cmd/api/main.go` |
   | NestJS/Fastify | `package.json` with `@nestjs/core` (+ `@nestjs/platform-fastify`), `nest-cli.json`, `drizzle-orm`/`drizzle.config.ts`, **no** `knexfile.js` and no separate frontend folder |

   **Node.js is the one real trap**: `knexfile.js` + a split `backend/`/`frontend/` layout means `docker-nodejs-react` (Express+Knex+React) — a completely different stack from a single-service NestJS project with Drizzle. Get this wrong and every step below checks the wrong health path. If both backend and frontend Dockerfiles exist, confirm which one you're checking before proceeding, or check both.

2. **Read the matching skill in this plugin** (`../docker-<stack>/SKILL.md`) for that stack's exact expected `HEALTHCHECK`, compose gating, and ports — don't rely on memory, the pattern differs in stack-specific ways (see the table in step 5). If the project's own Dockerfile/compose diverges from the skill's pattern, note the divergence in your report; it may be intentional, but it's worth flagging.

3. **Build for real.** `docker compose build` (or `docker build` per-service if there's no compose file yet). Capture the real duration and the real exit code — a build failure here is a bug in the Dockerfile the student needs told about immediately, not something to paper over.

4. **Bring the stack up for real.** Use `docker compose up -d` when the project has Compose. For a standalone Dockerfile, use `docker run` with the ports and runtime configuration documented by the project. Respect the gating pattern each stack actually uses (see the table below) rather than immediately polling before migrations could possibly be done:
   - **Spring/Kotlin/Groovy and ASP.NET**: the application container itself runs its migration tool (Flyway / Evolve) at startup, gated only by the *database* being healthy (ASP.NET additionally needs its one-shot `db-init` to have created the database first, since SQL Server creates no database on its own). Expect the app container to take longer to answer healthy on a cold start — this is normal, not a failure, up to the documented `start_period`/healthcheck retry budget.
   - **FastAPI, Go/Gin, NestJS**: migrations already ran and exited in a separate one-shot `migrate` service (`condition: service_completed_successfully`) *before* the `api` container was even created. If `api` doesn't come up quickly here, migrations are **not** the first suspect — check `docker compose logs migrate` to confirm it exited 0, then look elsewhere (bad `DATABASE_URL`, a crash in `api` itself).
   - **Node.js+React**: there is no Compose-level healthcheck/gating at all for this stack as documented — readiness is handled by the `wait-for.sh` → `startup.sh` chain running *inside* the `backend` container's own `command:`. Confirm that chain actually completed (check the container's logs for the Knex migration output) rather than looking for a `service_healthy` condition that doesn't exist here.
   - **Next.js**: no database, no migration step, no documented container healthcheck — just confirm the container stays up and answers on its port.

5. **Poll the real health mechanism for that stack — never a generic one:**

   | Stack | Health mechanism | How you check it | Known trap |
   |---|---|---|---|
   | Spring/Kotlin/Groovy | Only present if Actuator was added: `GET /actuator/health/readiness` and `/actuator/health/liveness` | `curl -f http://localhost:<port>/actuator/health/readiness` | The root `/actuator/health` aggregates every indicator (including optional ones like mail) and can answer 503 for an unrelated reason — never poll it directly. If Actuator wasn't added at all, there's no endpoint: confirm the app responds on its actual API port instead and say so explicitly in the report. |
   | ASP.NET | `GET /health`, **only if** `AddHealthChecks()` + `MapHealthChecks("/health")` are both registered in `Program.cs` | `grep` the project's `Program.cs` for both calls before assuming the endpoint exists; `curl -f http://localhost:<port>/health` | If only one of the two calls is present, there's no real endpoint — report that instead of a false negative/positive. Also confirm `SELECT name FROM sys.tables` isn't just the Evolve `changelog` table (the `.csproj` not copying `db/**/*.sql` makes the app run on an empty schema with no error). |
   | FastAPI | No real health endpoint — `GET /swagger-ui/index.html` is the documented compromise | `curl -f http://localhost:8000/swagger-ui/index.html` | A 200 here proves the process is up and serving HTTP, nothing about the database. State this limitation in the report rather than calling it "healthy" the way you would for Go/NestJS's real `/healthz`. |
   | Go/Gin | Container `HEALTHCHECK` is the binary's own `healthcheck` subcommand hitting `/healthz` (liveness only, never `/readyz`) | `docker inspect --format='{{json .State.Health}}' <container>` to read Docker's own verdict, and independently `curl -f http://localhost:8080/healthz` | The image is `distroless/static:nonroot` — no shell, no `curl` inside the container, so you can only exec Docker's own healthcheck status, not shell into it. `/readyz` (database-aware) exists too but is never what the container `HEALTHCHECK` itself polls. |
   | NestJS/Fastify | Container `HEALTHCHECK` is `node -e fetch(...)` against `/healthz` | `docker inspect --format='{{json .State.Health}}' <container>`, and `curl -f http://localhost:8081/healthz` | `node:24-slim` has no `curl`/`wget` either, same reasoning as Go. `/readyz` is database-aware and exists too, but isn't what the container-level `HEALTHCHECK` polls. |
   | Node.js+React backend | No container `HEALTHCHECK` documented for this stack | `curl -f http://localhost:5000/` (or whatever route actually exists) once `wait-for.sh`/`startup.sh` have visibly completed in the logs | Don't report "unhealthy" just because `docker inspect` shows no health status at all — that's expected here, not a defect, unless the student's own Dockerfile added one that you should then actually check. |
   | Node.js+React frontend (classic) | Dev server on port 3000; production alternative is nginx serving a static build on port 80 | `curl -f http://localhost:3000/` or `:80/` depending on which Dockerfile is in use | The production nginx variant needs `nginx.conf`'s SPA fallback (`try_files $uri $uri/ /index.html`) — a 404 on a client-side route (not `/`) while `/` works is the specific symptom of a missing fallback. |
   | Next.js | No documented container healthcheck | `curl -f http://localhost:<port>/` | Confirm `output: 'standalone'` is actually set in `next.config.ts` first if the build stage failed to produce `server.js` — that's the single hard prerequisite this Dockerfile depends on. |

6. **On any failure, before reporting anything:** collect `docker compose logs <service>` for the failing service or `docker logs <container>` for a standalone container, and the real exit code (`docker inspect --format='{{.State.ExitCode}}' <container>` or `docker compose ps`). Quote the actual relevant log line in your report — never paraphrase a guess at what might be wrong.

7. **Known cross-stack traps worth checking opportunistically while you're in there:**
   - A named volume mounted over an upload directory needs correct ownership baked into the image (`--chown=node:node` for NestJS, the `chown app:app` + `USER app` ordering for FastAPI, `COPY --chown=nonroot:nonroot` for Go) — a volume that ends up `root`-owned makes every upload fail as a 500 with no obvious Dockerfile-level symptom. If the project has upload functionality, a quick `docker compose exec <api-service> ls -la <upload-dir>` is worth it.
   - MySQL 9 crash-loops if the compose file still has `--default_authentication_plugin=mysql_native_password` on the `db` service — check `docker compose logs db` for an immediate exit if `db` never goes healthy.
   - SQL Server exits immediately if `MSSQL_SA_PASSWORD` doesn't meet its complexity rules (8+ chars, three of: upper/lower/digit/symbol) — again, `docker compose logs sqlserver`/`db` shows this immediately rather than it looking like a slow start.

## Output format

Report honestly and briefly — every claim backed by something you just ran:

```
STACK: <detected stack>
BUILD: ok, <Xs> | FAILED — <real error excerpt>
UP: ok | FAILED — <which service, real exit code>
HEALTH: <mechanism used> → <result>
  e.g. "GET /healthz → 200 (verified via docker inspect .State.Health AND a direct curl)"
  e.g. "GET /swagger-ui/index.html → 200 — note: this stack has no real health endpoint, this only proves the process is serving HTTP"
VERDICT: healthy | unhealthy — <the one concrete fix, pointing at the owning docker-*/language-plugin skill>
```

Never say "looks fine" or "should work" — either you ran it and it answered correctly, or you report exactly what you ran and what came back instead.
