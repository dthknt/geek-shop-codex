---
name: docker-spring-boot
description: Dockerizing a Java Spring Boot 4 / Java 25 application in the erudio style — simple or multi-stage Dockerfile (chosen up front), JDK base image alternatives, .dockerignore, Docker Compose recipes with healthchecks for MySQL, PostgreSQL, MariaDB, SQL Server and Oracle, a microservices topology (Eureka, gateway, Zipkin), and connecting to a host-machine database.
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md) and [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md) for the underlying concepts and conventions this skill builds on.

# Dockerizing Spring Boot — erudio style

Always resolve the latest stable image versions at the time you write the file — never copy a version from an old project. Use explicit major versions for infrastructure images (the database, Zipkin…) to avoid surprise breaking changes; use `latest` (or a run-id tag) only for application images from your own registry.

---

## Before writing the Dockerfile — ask how the image is built

Ask once, at the start of this skill, weighing the project's complexity (skip the question when the project already records the answer):

**"Should the image be built from a jar you build outside Docker (simple), or should Docker build the application itself (multi-stage)?"**

| | Simple (default) | Multi-stage |
|---|---|---|
| Dockerfile | 3 lines: `FROM`, `COPY target/*.jar`, `ENTRYPOINT` | Build stage (Maven/Gradle + JDK) + slim runtime stage |
| Build | `mvn clean package` first (tests run there), then `docker build` | `docker build` alone — no local JDK/Maven needed |
| Best for | Local development, CI that already builds the jar (the usual pipeline: build → test → image) | Reproducible builds on any machine, teams without a local toolchain |
| Cost | Requires the jar to exist; the image is only as reproducible as the build machine | Slower cold builds; the build stage re-downloads dependencies unless cached; **tests are skipped in the image build** unless you run them in a stage |

If the developer has no preference: simple for a single service in a pipeline that already runs `mvn clean package`; multi-stage when the image must build anywhere.

Also ask which JDK distribution to use, or default to Eclipse Temurin (below).

---

## JDK base images

Any of these publishes Java 25 images (checked against their registries); pick one and keep the JDK version equal to the project's `java.version`:

| Distribution | Image (JDK 25) |
|---|---|
| Eclipse Temurin (default) | `eclipse-temurin:25-jdk` (JRE: `eclipse-temurin:25-jre`) |
| Amazon Corretto | `amazoncorretto:25` |
| BellSoft Liberica | `bellsoft/liberica-openjdk-debian:25` |
| Azul Zulu | `azul/zulu-openjdk:25` |
| SAP SapMachine | `sapmachine:25` |
| IBM Semeru (OpenJ9) | `ibm-semeru-runtimes:open-25-jdk` |
| Microsoft Build of OpenJDK | `mcr.microsoft.com/openjdk/jdk:25-ubuntu` |

Not `openjdk` (deprecated on Docker Hub). Use the JDK variant, not the JRE, unless you have a reason to slim the image and have tested the application (fonts, native libraries) on it. A distribution matching the cloud you deploy to (Corretto on AWS) is a legitimate reason to switch.

---

## Dockerfile — simple

```dockerfile
FROM eclipse-temurin:25-jdk
COPY target/*.jar app.jar
ENTRYPOINT ["java","-jar","/app.jar"]
```
- `COPY target/*.jar app.jar` assumes `mvn clean package` ran before `docker build`.
- A plain fat jar is enough: the applications in these skills run correctly from `java -jar` (libraries that generate code at runtime, such as JasperReports, need their in-memory compiler on the classpath — the jar itself stays the same).

`.dockerignore` — keep the build context to the jar:
```
*
!target/*.jar
```

## Dockerfile — multi-stage

```dockerfile
FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /workspace
COPY pom.xml .
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:25-jdk
COPY --from=build /workspace/target/*.jar app.jar
ENTRYPOINT ["java","-jar","/app.jar"]
```
- Copying `pom.xml` and resolving dependencies **before** copying `src` lets Docker cache the dependency layer.
- `-DskipTests` because the integration tests need Docker (Testcontainers) and cannot run inside `docker build`; run the tests in the CI job before building the image.
- With Gradle (if the project uses it) the build stage runs `gradle bootJar` on a Gradle image and copies `build/libs/*.jar` — not covered by the course, translate and test it.
- The `.dockerignore` for this variant excludes `target` and `.git` instead of allowing only the jar:
```
target
.git
```

---

## Docker Compose — single app + database (local dev)

The app connects to the database container by service name (`db`), and **waits until the database is healthy**. Without the healthcheck and `condition: service_healthy`, the app starts while the database is still initializing, fails at Flyway/Hikari start-up and, with `restart: always`, crash-loops about five times before it works.

```yaml
services:
  db:
    image: mysql:9
    restart: always
    environment:
      TZ: America/Sao_Paulo
      MYSQL_ROOT_PASSWORD: admin123
      MYSQL_USER: docker
      MYSQL_PASSWORD: admin123
      MYSQL_DATABASE: rest_with_spring_boot_erudio
    ports:
      - "3308:3306"
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1", "-uroot", "-padmin123"]
      interval: 5s
      timeout: 5s
      retries: 20
    networks:
      - erudio-network

  app:
    image: leandrocgsi/{app-name}:latest
    restart: always
    build:
      context: .
      dockerfile: Dockerfile
    environment:
      TZ: America/Sao_Paulo
      SPRING_DATASOURCE_URL: jdbc:mysql://db:3306/rest_with_spring_boot_erudio?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&enabledTLSProtocols=TLSv1.2
      SPRING_DATASOURCE_USERNAME: docker
      SPRING_DATASOURCE_PASSWORD: admin123
    ports:
      - "8080:8080"
    depends_on:
      db:
        condition: service_healthy
    networks:
      - erudio-network

networks:
  erudio-network:
    name: erudio-network
    driver: bridge
```
- **Do not add `command: mysqld --default_authentication_plugin=mysql_native_password`** on MySQL 9: the option was removed and the container crash-loops. MySQL 9 works with its default authentication.
- Port `3308:3306` avoids a clash with a MySQL already installed on the host; the JDBC URL between containers keeps the container port `3306`.
- The healthcheck user/password must match `MYSQL_ROOT_PASSWORD`. The health-gated `depends_on` form is what makes `docker compose up` deterministic.

### Per database

The database is chosen per project (MySQL is the default); swap the image, environment, healthcheck and JDBC URL, and the rest of the file is the same. Every healthcheck below was run against the real image:

| Database | Image | Environment | Healthcheck `test` | JDBC URL from the `app` container |
|---|---|---|---|---|
| **MySQL** | `mysql:9` | `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE` | `["CMD","mysqladmin","ping","-h","127.0.0.1","-uroot","-padmin123"]` | `jdbc:mysql://db:3306/app?...` |
| **MariaDB** | `mariadb:11` | `MARIADB_ROOT_PASSWORD`, `MARIADB_DATABASE` | `["CMD","healthcheck.sh","--connect","--innodb_initialized"]` | `jdbc:mariadb://db:3306/app` |
| **PostgreSQL** | `postgres:17` | `POSTGRES_PASSWORD`, `POSTGRES_DB` | `["CMD-SHELL","pg_isready -U postgres -d app"]` | `jdbc:postgresql://db:5432/app` |
| **SQL Server** | `mcr.microsoft.com/mssql/server:2022-latest` | `ACCEPT_EULA: "Y"`, `MSSQL_SA_PASSWORD` (strong password) | `["CMD-SHELL","/opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P \"$$MSSQL_SA_PASSWORD\" -Q \"SELECT 1\" || exit 1"]` (`start_period: 20s`) | `jdbc:sqlserver://db:1433;databaseName=app;encrypt=false` |
| **Oracle** | `gvenzl/oracle-free:23-slim-faststart` | `ORACLE_PASSWORD`, `APP_USER`, `APP_USER_PASSWORD` | `["CMD","healthcheck.sh"]` (`start_period: 60s`, `retries: 40`) | `jdbc:oracle:thin:@//db:1521/FREEPDB1` |

- **SQL Server does not create a database from an environment variable** — add a one-shot service that creates it after the server is healthy, and make the app depend on that service (`condition: service_completed_successfully`):
```yaml
  db-init:
    image: mcr.microsoft.com/mssql/server:2022-latest
    depends_on:
      db:
        condition: service_healthy
    restart: "no"
    command: /opt/mssql-tools18/bin/sqlcmd -C -S db -U sa -P "Admin123!Strong" -Q "IF DB_ID('app') IS NULL CREATE DATABASE app"
```
- **Oracle** creates the application user from `APP_USER` (Flyway needs an empty schema of its own, not `SYSTEM`); the image is several GB and takes minutes to become healthy on the first start.
- Keep `SPRING_DATASOURCE_USERNAME/PASSWORD` in step with the user the database image creates (`root`/`docker`, `postgres`, `sa`, `app`…).

---

## Docker Compose — microservices

Full microservices stack with Eureka naming server, API gateway, Zipkin tracing, multiple databases and services. Each service gets its own database container, gated by a healthcheck like the one above.

```yaml
services:

  zipkin-server:
    image: openzipkin/zipkin:{version}
    ports:
      - 9411:9411
    restart: always
    networks:
      - erudio-network

  naming-server:
    image: leandrocgsi/naming-server:latest
    ports:
      - 8761:8761
    restart: always
    depends_on:
      - zipkin-server
    networks:
      - erudio-network

  api-gateway:
    image: leandrocgsi/api-gateway:latest
    ports:
      - 8765:8765
    restart: always
    depends_on:
      - zipkin-server
      - naming-server
    environment:
      SPRING_ZIPKIN_BASEURL: http://zipkin-server:9411
      EUREKA_CLIENT_SERVICEURL_DEFAULTZONE: http://naming-server:8761/eureka
    networks:
      - erudio-network

  book-db:
    image: mysql:9
    restart: always
    environment:
      TZ: America/Sao_Paulo
      MYSQL_ROOT_PASSWORD: admin123
      MYSQL_USER: docker
      MYSQL_PASSWORD: admin123
      MYSQL_DATABASE: book_service
    ports:
      - 3310:3306
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1", "-uroot", "-padmin123"]
      interval: 5s
      timeout: 5s
      retries: 20
    networks:
      - erudio-network

  exchange-db:
    image: mysql:9
    restart: always
    environment:
      TZ: America/Sao_Paulo
      MYSQL_ROOT_PASSWORD: admin123
      MYSQL_USER: docker
      MYSQL_PASSWORD: admin123
      MYSQL_DATABASE: exchange_service
    ports:
      - 3308:3306
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1", "-uroot", "-padmin123"]
      interval: 5s
      timeout: 5s
      retries: 20
    networks:
      - erudio-network

  book-service:
    image: leandrocgsi/book-service:latest
    restart: always
    environment:
      TZ: America/Sao_Paulo
      SPRING_ZIPKIN_BASEURL: http://zipkin-server:9411
      EUREKA_CLIENT_SERVICEURL_DEFAULTZONE: http://naming-server:8761/eureka
      SPRING_DATASOURCE_URL: jdbc:mysql://book-db:3306/book_service?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&enabledTLSProtocols=TLSv1.2
      SPRING_DATASOURCE_USERNAME: docker
      SPRING_DATASOURCE_PASSWORD: admin123
    ports:
      - 8100:8100
    depends_on:
      naming-server:
        condition: service_started
      zipkin-server:
        condition: service_started
      book-db:
        condition: service_healthy
    networks:
      - erudio-network

  exchange-service:
    image: leandrocgsi/exchange-service:latest
    restart: always
    environment:
      TZ: America/Sao_Paulo
      SPRING_ZIPKIN_BASEURL: http://zipkin-server:9411
      EUREKA_CLIENT_SERVICEURL_DEFAULTZONE: http://naming-server:8761/eureka
      SPRING_DATASOURCE_URL: jdbc:mysql://exchange-db:3306/exchange_service?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&enabledTLSProtocols=TLSv1.2
      SPRING_DATASOURCE_USERNAME: docker
      SPRING_DATASOURCE_PASSWORD: admin123
    ports:
      - 8000:8000
    depends_on:
      naming-server:
        condition: service_started
      zipkin-server:
        condition: service_started
      exchange-db:
        condition: service_healthy
    networks:
      - erudio-network

networks:
  erudio-network:
    name: erudio-network
    driver: bridge
```
Each database gets a distinct host port so they do not collide with each other or with a local installation.

---

## Hybrid: services in Docker, database on the host

When you want to run services containerized but connect to a database already running on the host machine, use `host.docker.internal` instead of a database service name.

```yaml
services:
  book-service:
    image: leandrocgsi/book-service
    restart: always
    build:
      context: ./book-service
      dockerfile: Dockerfile
    environment:
      TZ: America/Sao_Paulo
      SPRING_DATASOURCE_URL: jdbc:mysql://host.docker.internal:3306/book_service?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&enabledTLSProtocols=TLSv1.2
      SPRING_DATASOURCE_USERNAME: docker
      SPRING_DATASOURCE_PASSWORD: admin123
    ports:
      - 8100:8100
    networks:
      - erudio-network

networks:
  erudio-network:
    name: erudio-network
    driver: bridge
```

---

## Day-to-day notes

- After editing an **already-applied Flyway migration** (only acceptable in a course/demo project), the database volume holds the old checksum: recreate it with `docker compose down -v`, then `up` again.
- Port `8080` is often taken on a developer's machine: publish another host port (`"8081:8080"`) and point clients at it.
- E-mail credentials are not in the compose file; add `EMAIL_USERNAME` / `EMAIL_PASSWORD` to the `app` environment when the app must send mail.
- The `image:` name in the compose file must match the repository the CI pipeline pushes to (`<user>/<app>`), or `docker compose build` and the pushed image diverge.

---

## Health checks for Kubernetes and Compose (Spring Actuator)

If deploying to Kubernetes (or gating a Compose service on the application), add the Actuator dependency and publish the probe groups the `kubernetes-fundamentals` skill's manifests point at:

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-actuator</artifactId>
</dependency>
```
```yaml
management:
  endpoint:
    health:
      probes:
        enabled: true
  endpoints:
    web:
      exposure:
        include: health
```
Probe **`/actuator/health/readiness`** for readiness and **`/actuator/health/liveness`** for liveness/startup — different paths, never the root `/actuator/health` (it aggregates every indicator, including optional ones such as mail, and answers `503` when any of them is down). With Spring Security, make `/actuator/health/**` public; every other Actuator endpoint stays denied. See `kubernetes-fundamentals` for the full Deployment manifest.

---

## Key rules

- **Ask first**: simple (COPY the jar) or multi-stage; and the JDK distribution.
- **Network**: always declare a named bridge network (`erudio-network`). Never rely on the default Compose network — explicit is better.
- **TZ**: always set `TZ: America/Sao_Paulo` on every service (or the project's zone).
- **Healthchecks**: every database service has one, and services that need it use `depends_on: { db: { condition: service_healthy } }` — a bare `depends_on: - db` only orders startup.
- **MySQL 9**: no `command: mysqld --default_authentication_plugin=...`.
- **DB ports**: map to a different host port when a local database is already running (e.g. `3308:3306`, `3310:3306`). Each DB in a multi-service stack gets a distinct host port.
- **JDBC URL**: follow the database (table above); for MySQL containers include `useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&enabledTLSProtocols=TLSv1.2`.
- **`restart: always`** on every service in production/staging compose files.
- **`build` block**: include only when building locally from source. Remove it for production compose files that pull from a registry.
- **`version` field**: omitted — obsolete in modern Compose (v2+).
- **Image versions**: explicit major versions for infrastructure; `latest` (or the CI run id) only for your own application images.
- **`.dockerignore`**: `*` + `!target/*.jar` for the simple Dockerfile; `target` + `.git` for multi-stage.
- **No `spring-boot-docker-compose` dependency**: Docker Compose is managed externally.

---

## Next step (offer it, don't force it)

Once the image builds and the stack comes up (the `container-check` skill verifies that for real), the usual next steps are:

1. **A pipeline that builds and pushes this image on every commit** — the `erudio-cicd` plugin (`ci-github-actions`, `ci-azure-pipelines`, `ci-gitlab`, …), if you have it.
2. **Somewhere to run it** — the `erudio-infra` plugin plans the cloud infrastructure (registry, compute, database, secrets) and hands the pipeline the names it needs. It can also come *before* the pipeline.

Mention only the plugins visible in the session; if one isn't installed, say it exists as a separate plugin and what it would give. Offer, in one sentence, and let the developer choose.
