---
name: docker-aspnet
description: 'Dockerizing an ASP.NET application in the erudio style — the multi-stage Dockerfile (4 stages, mcr.microsoft.com/dotnet/aspnet runtime base, USER $APP_UID, /p:UseAppHost=false), docker-compose.yml with Portainer, SQL Server via host.docker.internal, ASPNETCORE_ENVIRONMENT=Development, the __ section separator in env vars, UserSecrets and HTTPS certificate volumes, and .dockerignore rules.'
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md) and [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md) for the underlying concepts and conventions this skill builds on.

# Dockerizing ASP.NET — erudio style

Use the latest stable image versions at the time of writing. The application image is tagged `latest` (plus the run id in CI). SQL Server uses `2022-latest` — a rolling tag inside the 2022 line, never bare `latest`, which can jump to a new major version and change behavior under you. Portainer is a local management tool, so `latest` is acceptable there.

---

## Dockerfile

Multi-stage build. Four named stages: `base` → `build` → `publish` → `final`. The `base` stage is also used directly by Visual Studio's fast-mode debugger.

```dockerfile
# Stage 1 — base runtime image
# Used when running from VS in fast mode (Default for Debug configuration)
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
USER $APP_UID
WORKDIR /app
EXPOSE 8080
EXPOSE 8443

# Stage 2 — SDK image for compilation
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
COPY ["MyApp/MyApp.csproj", "MyApp/"]
RUN dotnet restore "./MyApp/MyApp.csproj"
COPY . .
WORKDIR "/src/MyApp"
RUN dotnet build "./MyApp.csproj" -c $BUILD_CONFIGURATION -o /app/build

# Stage 3 — publish
# Used to publish the service project to be copied to the final stage
FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "./MyApp.csproj" \
    -c $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

# Stage 4 — final runtime image
# Used in production or when running from VS in regular mode
FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "MyApp.dll"]
```

### Stage rules

| Stage | Base image | Purpose |
|---|---|---|
| `base` | `mcr.microsoft.com/dotnet/aspnet:{version}` | Runtime only — no SDK. Used by VS fast-mode and as the final image base |
| `build` | `mcr.microsoft.com/dotnet/sdk:{version}` | Full SDK — compiles the project. Never shipped |
| `publish` | `build` | Publishes the compiled output. Never shipped |
| `final` | `base` | Copies published output from `publish`. This is the shipped image |

- Always `mcr.microsoft.com/dotnet/aspnet` for runtime — not `dotnet/runtime` (web server not included) and not `dotnet/sdk` (too large).
- `USER $APP_UID` in `base` — runs as a non-root user in production. Required for security compliance.
- `COPY [".csproj"]` + `dotnet restore` before `COPY . .` — layers the restore separately so the NuGet package cache is reused when only source files change.
- `/p:UseAppHost=false` in `dotnet publish` — disables the native executable wrapper. Container entrypoint uses `dotnet <dll>` directly.
- Both `EXPOSE 8080` and `EXPOSE 8443` — HTTP and HTTPS ports both declared.
- `ARG BUILD_CONFIGURATION=Release` — can be overridden at build time with `--build-arg BUILD_CONFIGURATION=Debug`.

---

## docker-compose.yml — single app with Portainer

The standard local dev setup: application service connecting to a SQL Server instance already running on the host machine, plus Portainer for container management.

```yaml
services:
  my-app:
    image: leandrocgsi/my-app:latest
    build:
      context: .
      dockerfile: MyApp/Dockerfile
    environment:
      - ASPNETCORE_ENVIRONMENT=Development
      - ConnectionStrings__DefaultConnection=Data Source=host.docker.internal,1433;Initial Catalog=my_db;User Id=sa;Password=@Admin123;TrustServerCertificate=True;
    ports:
      - "8080:8080"
      - "8443:8443"
    volumes:
      - ${APPDATA}/Microsoft/UserSecrets:/home/app/.microsoft/usersecrets:ro
      - ${APPDATA}/Microsoft/UserSecrets:/root/.microsoft/usersecrets:ro
      - ${APPDATA}/ASP.NET/Https:/home/app/.aspnet/https:ro
      - ${APPDATA}/ASP.NET/Https:/root/.aspnet/https:ro
    networks:
      - erudio-network

  portainer:
    image: portainer/portainer-ce:latest
    restart: always
    ports:
      - 9000:9000
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - portainer_data:/data
    networks:
      - erudio-network

networks:
  erudio-network:
    driver: bridge

volumes:
  portainer_data:
```

---

## SQL Server in a container

SQL Server starts **empty**: the image creates no application database. The application (in `Development`) runs its migrations at startup, and a migration tool creates tables and inserts data — it does not create the database itself. Connecting to a database that does not exist fails with `Cannot open database "my_db" requested by the login`. So whenever SQL Server runs in a container, something must create the database first.

### Only the database (application on the host)

```yaml
services:
  sqlserver:
    image: mcr.microsoft.com/mssql/server:2022-latest
    container_name: sqlserver
    ports:
      - "1433:1433"
    environment:
      ACCEPT_EULA: "Y"
      MSSQL_SA_PASSWORD: "@Admin123"
    volumes:
      - sqlserver_data:/var/opt/mssql

volumes:
  sqlserver_data:
```

`sqlserver_data` keeps the databases when the container is removed. Create the database once:

```bash
docker exec sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P '@Admin123' -C \
  -Q "IF DB_ID('my_db') IS NULL CREATE DATABASE [my_db]"
```

### Application + SQL Server + Portainer, all in Compose

For a clean machine or a demo. A **healthcheck** on SQL Server (it takes several seconds to accept logins), a one-shot **`db-init`** service that creates the database once SQL Server is healthy, and `depends_on` conditions make the application start only after both.

```yaml
services:
  sqlserver:
    image: mcr.microsoft.com/mssql/server:2022-latest
    environment:
      - ACCEPT_EULA=Y
      - MSSQL_SA_PASSWORD=@Admin123
    ports:
      - "1433:1433"
    volumes:
      - sqlserver_data:/var/opt/mssql
    healthcheck:
      test: ["CMD-SHELL", "/opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P '@Admin123' -C -Q 'SELECT 1' || exit 1"]
      interval: 10s
      timeout: 5s
      retries: 12
      start_period: 20s
    restart: always
    networks:
      - erudio-network

  db-init:
    image: mcr.microsoft.com/mssql/server:2022-latest
    depends_on:
      sqlserver:
        condition: service_healthy
    command: /opt/mssql-tools18/bin/sqlcmd -S sqlserver -U sa -P '@Admin123' -C -Q "IF DB_ID('my_db') IS NULL CREATE DATABASE [my_db]"
    restart: "no"
    networks:
      - erudio-network

  my-app:
    image: leandrocgsi/my-app:latest
    build:
      context: .
      dockerfile: MyApp/Dockerfile
    environment:
      - ASPNETCORE_ENVIRONMENT=Development
      - ConnectionStrings__DefaultConnection=Data Source=sqlserver,1433;Initial Catalog=my_db;User Id=sa;Password=@Admin123;TrustServerCertificate=True;
    ports:
      - "8080:8080"
      - "8443:8443"
    depends_on:
      db-init:
        condition: service_completed_successfully
    networks:
      - erudio-network

  portainer:
    image: portainer/portainer-ce:latest
    restart: always
    ports:
      - 9000:9000
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - portainer_data:/data
    networks:
      - erudio-network

networks:
  erudio-network:
    driver: bridge

volumes:
  sqlserver_data:
  portainer_data:
```

- Inside the Compose network the host name is the **service name** (`sqlserver`), not `host.docker.internal`. The comma is the SQL Server port separator — never a colon.
- `sqlcmd` lives in `/opt/mssql-tools18/bin` in the 2022 image; `-C` trusts the container's self-signed certificate.
- **The image must contain the migration scripts.** A tool such as Evolve reads `db/migrations` from the working directory (`/app`); `dotnet publish` does not copy `.sql` files unless the application `.csproj` says so (`<None Update="db\**\*.sql" CopyToOutputDirectory="PreserveNewest" />`). Without it the log reads `No migration script found.` and the application runs on an empty schema even though `db-init` succeeded (checked). `SELECT name FROM sys.tables` showing only the tool's own table (`changelog`) is the symptom.
- Plain `depends_on: - sqlserver` only orders the *start* of the containers; it does not wait for SQL Server to accept logins. Without `condition: service_healthy` the application starts while SQL Server is still booting and exits.
- `db-init` exits when done (`restart: "no"`); `service_completed_successfully` makes the application wait for that exit.
- The password `@Admin123` meets SQL Server's complexity rules (8+ characters with three of: upper, lower, digit, symbol); a weaker password makes the container exit at once — check `docker compose logs sqlserver`. Keep the same password in the healthcheck, `db-init` and the connection string.

---

## Environment variable conventions

### Section separator — double underscore

ASP.NET Core configuration maps `__` (double underscore) in environment variables to `:` (colon) in the config key path:

```yaml
# In docker-compose.yml — environment variable
ConnectionStrings__DefaultConnection=Data Source=...

# Equivalent config key in appsettings.json / C# code
configuration["ConnectionStrings:DefaultConnection"]
```

This is how nested JSON sections are overridden via environment variables — single underscore is not enough and will silently fail.

### `ASPNETCORE_ENVIRONMENT`

Always set to `Development` in local and staging Compose files. Required for detailed error pages and Swagger UI to be accessible, and for any startup migration step guarded by an `environment.IsDevelopment()` check. Never set `ASPNETCORE_ENVIRONMENT=Production` in a Compose file used for local dev.

### PORT override

The application binds to `http://*:{PORT}` where `PORT` defaults to `8080`:

```csharp
var port = Environment.GetEnvironmentVariable("PORT") ?? "8080";
app.Run($"http://*:{port}");
```

To run on a different port without rebuilding, override `PORT` in the Compose environment block.

---

## Volumes — UserSecrets and HTTPS certificates

The volume mounts in the application service exist to support Visual Studio's HTTPS development certificate and user secrets when running the container from VS:

```yaml
volumes:
  - ${APPDATA}/Microsoft/UserSecrets:/home/app/.microsoft/usersecrets:ro
  - ${APPDATA}/Microsoft/UserSecrets:/root/.microsoft/usersecrets:ro
  - ${APPDATA}/ASP.NET/Https:/home/app/.aspnet/https:ro
  - ${APPDATA}/ASP.NET/Https:/root/.aspnet/https:ro
```

- `UserSecrets` — mounts the local `secrets.json` store into the container so development credentials (email passwords, JWT secrets) are available without hardcoding them.
- Each path is mounted twice — once for the `app` user (`/home/app`) and once for `root` (`/root`), because the container may run as either depending on the VS debug mode. `:ro` — read-only, the container never writes to these paths.

These volumes are only meaningful when running from Visual Studio on Windows (`${APPDATA}` is empty on Linux/macOS and Compose only warns). In a CI/CD pipeline or pure Docker build, they can be omitted — credentials should come from environment variables or a secrets manager instead.

---

## Portainer

Portainer is always included in the Compose stack for container management. It requires access to the Docker socket and a named volume for persistent data.

```yaml
portainer:
  image: portainer/portainer-ce:latest
  restart: always
  ports:
    - 9000:9000
  volumes:
    - /var/run/docker.sock:/var/run/docker.sock
    - portainer_data:/data
  networks:
    - erudio-network
```

`/var/run/docker.sock:/var/run/docker.sock` — grants Portainer access to the Docker daemon. Required — Portainer cannot function without it. `portainer_data` declared in the top-level `volumes:` block — persistent across container restarts.

Portainer UI: `http://localhost:9000`

---

## Common docker commands

```bash
docker compose up --build
docker compose up -d
docker compose down
docker compose down -v
docker compose logs -f my-app
docker compose build my-app
docker build -f MyApp/Dockerfile -t leandrocgsi/my-app:latest .
```

`docker build` context is always the **solution root** (`.`), not the project folder — the Dockerfile copies `.csproj` files with paths relative to the solution root (`MyApp/MyApp.csproj`).

---

## .dockerignore

```
**/.classpath
**/.dockerignore
**/.env
**/.git
**/.gitignore
**/.vs
**/.vscode
**/*.*proj.user
**/bin
**/obj
**/node_modules
**/docker-compose*
**/Dockerfile*
**/secrets.dev.yaml
LICENSE
README.md
!**/.gitignore
!.git/HEAD
!.git/config
!.git/packed-refs
!.git/refs/heads/**
```

`**/bin` and `**/obj` — most important excludes. Without them, the build context includes all compiled output, which is large and stale.

---

## Kubernetes health checks

ASP.NET has no health endpoint until you register one. It needs **both** registrations — no extra NuGet package, health checks are part of the ASP.NET Core shared framework:

```csharp
// Program.cs
builder.Services.AddHealthChecks();   // before builder.Build()
app.MapHealthChecks("/health");       // before app.Run()
```

`GET /health` answers `200` with `Healthy`. Probe path: `/health`. If it isn't registered, omit `readinessProbe`/`livenessProbe` entirely rather than pointing at a path that doesn't exist — see `kubernetes-fundamentals`. When migrations run at startup, give the probes an `initialDelaySeconds` (or a `startupProbe`) so a slow first start does not trigger a restart loop.

---

## Key rules

- Base image is always `mcr.microsoft.com/dotnet/aspnet:{version}` — runtime only. Never ship the SDK image.
- `COPY [".csproj"]` + `dotnet restore` before `COPY . .` — preserves the NuGet layer cache.
- `/p:UseAppHost=false` in `dotnet publish` — always, when entrypoint is `dotnet <dll>`.
- `USER $APP_UID` in the `base` stage — runs as non-root in production.
- `EXPOSE 8080` and `EXPOSE 8443` both always declared — HTTP and HTTPS.
- Double underscore `__` for section separator in env vars — single underscore silently fails.
- Connection string port separator is a comma: `host.docker.internal,1433` — not a colon.
- `host.docker.internal` when SQL Server runs on the host; service name (e.g. `sqlserver`) when it runs in a container.
- `restart: always` on Portainer and infrastructure services — not required on the application service for local dev.
- `docker build` context is the **solution root**, not the project subfolder.
- `**/bin` and `**/obj` always in `.dockerignore` — never send compiled output to the build context.
- UserSecrets and HTTPS certificate volumes are VS-only (`${APPDATA}` is unset on Linux) — omit them in CI/CD pipelines and on Linux/macOS hosts.
- SQL Server in a container needs a healthcheck, a database-creation step (`db-init`) and `depends_on` conditions — migrations do not create the database.
- SQL Server image tag is `2022-latest`, never bare `latest`.

---

## Next step (offer it, don't force it)

Once the image builds and the stack comes up (the `container-check` skill verifies that for real), the usual next steps are:

1. **A pipeline that builds and pushes this image on every commit** — the `erudio-cicd` plugin (`ci-github-actions`, `ci-azure-pipelines`, `ci-gitlab`, …), if you have it.
2. **Somewhere to run it** — the `erudio-infra` plugin plans the cloud infrastructure (registry, compute, database, secrets) and hands the pipeline the names it needs. It can also come *before* the pipeline.

Mention only the plugins visible in the session; if one isn't installed, say it exists as a separate plugin and what it would give. Offer, in one sentence, and let the developer choose.
