---
name: docker-groovy-spring-boot
description: Dockerizing a Groovy + Spring Boot application in the erudio style — Gradle (with the Groovy DSL) is the default build tool here, so the Dockerfile, .dockerignore and CI build step differ from the Java skill only in the build-tool default and one extra "single jar" rule (jar { enabled = false }); everything else (JDK base images, Compose recipes, healthchecks for MySQL/PostgreSQL/MariaDB/SQL Server/Oracle, microservices topology, Actuator probes) is identical to docker-spring-boot. Maven variant included.
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md), [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md), and — most importantly — [`../docker-spring-boot/SKILL.md`](../docker-spring-boot/SKILL.md). This skill only documents the delta from that one; every Docker Compose recipe, the healthcheck/`service_healthy` pattern, the five-database table, the network/TZ/JDBC conventions and the Actuator probe notes there apply unchanged here.

# Dockerizing Groovy + Spring Boot — erudio style

Groovy Spring Boot runs on the same JVM and packages the same way as Java Spring Boot — a single executable fat jar, the same `eclipse-temurin` base images, the same Compose recipes. The one thing that's genuinely different is the **default build tool**: erudio Groovy projects build with **Gradle** (the Groovy DSL, `@CompileStatic` applied through a compiler configuration script), not Maven — the opposite default from the Java/Kotlin skills. A Maven variant exists too (via the `gmavenplus-plugin`) and is covered below.

---

## Dockerfile — simple (Gradle default)

```dockerfile
FROM eclipse-temurin:25-jdk
COPY build/libs/*.jar app.jar
ENTRYPOINT ["java","-jar","/app.jar"]
```
- `COPY build/libs/*.jar app.jar` assumes `./gradlew clean build` (or `./gradlew bootJar`) ran before `docker build` — the reverse of `docker-spring-boot`'s Maven-first default.
- **Exactly one jar must match the wildcard.** The build sets `jar { enabled = false }` so Gradle's plain jar task never runs — only Boot's runnable jar ends up in `build/libs/`. Skipping that setting leaves two jars there, and which one `app.jar` becomes depends on file order — either disable the plain jar (the erudio convention) or explicitly exclude `build/libs/*-plain.jar` in `.dockerignore`.

`.dockerignore`:
```
*
!build/libs/*.jar
```

**Maven variant** — the same three lines with `COPY target/*.jar app.jar`, after `mvn clean package`; `.dockerignore` is `*` + `!target/*.jar` — identical to `docker-spring-boot`'s Maven default.

## Dockerfile — multi-stage (Gradle default)

```dockerfile
FROM eclipse-temurin:25-jdk AS build
WORKDIR /workspace
COPY gradlew .
COPY gradle gradle
COPY build.gradle settings.gradle gradle.properties ./
RUN chmod +x gradlew && ./gradlew --no-daemon dependencies > /dev/null
COPY src ./src
RUN ./gradlew --no-daemon bootJar -x test

FROM eclipse-temurin:25-jdk
COPY --from=build /workspace/build/libs/*.jar app.jar
ENTRYPOINT ["java","-jar","/app.jar"]
```
- The files copied **before** `src` are what the build needs to configure itself: `gradlew` and `gradle/` — which must include `gradle/compiler-config.groovy`, the `@CompileStatic` configuration script this skill has that the Java one has no equivalent of — plus `build.gradle`, `settings.gradle` and **`gradle.properties`** (`settings.gradle` reads plugin versions from it; a build stage missing it fails to configure).
- `-x test` because the integration specs need Docker (Testcontainers) and cannot run inside `docker build` — same reasoning as every other stack here, just Spock specs instead of JUnit tests.
- `.dockerignore` for this variant: `build`, `.gradle`, `.git`.

**Maven variant** — the compiler configuration script sits next to the pom and must be copied with it:
```dockerfile
FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /workspace
COPY pom.xml compiler-config.groovy ./
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:25-jdk
COPY --from=build /workspace/target/*.jar app.jar
ENTRYPOINT ["java","-jar","/app.jar"]
```
`.dockerignore`: `target`, `.git`.

---

## Docker Compose, networking, JDBC, health checks

No changes at all from `docker-spring-boot`: the single-app + database recipe with the healthcheck and `condition: service_healthy`, the five-database table (MySQL/MariaDB/PostgreSQL/SQL Server/Oracle), the microservices topology, the host-machine-database hybrid, `erudio-network`, `TZ: America/Sao_Paulo`, the JDBC URL conventions, and the Actuator probe endpoints (`/actuator/health/readiness`, `/actuator/health/liveness`) all describe the *runtime*, not the source language — a Groovy Spring Boot app is a JVM app like any other from Compose's or Kubernetes' point of view.

## GitHub Actions

The build step is `./gradlew clean build` (needs `chmod +x gradlew`, or a committed executable bit — see `docker-kotlin-spring-boot`'s note on the same problem) rather than `mvn clean package`; everything after the jar exists — image build, healthcheck, container-test stage, push — is identical to `docker-spring-boot`. With the Maven variant, use `mvn clean package` exactly as in the Java skill.

---

## Key rules

- Treat this as `docker-spring-boot` with one build-tool-default flip; never re-derive the Compose/Kubernetes patterns from scratch.
- **Gradle is the default here** (opposite of Java/Kotlin): `build/libs/*.jar`, `./gradlew clean build`. Maven is a supported variant, not the default.
- **One jar**: `jar { enabled = false }` in the Gradle build so `build/libs/*.jar` only ever matches the runnable jar.
- Multi-stage Gradle build copies `gradle.properties` and `gradle/` (with `compiler-config.groovy`) **before** `src` — a build stage missing either fails to configure or silently loses `@CompileStatic`.
- Do not skip tests/specs silently in the image build stage: run them in the CI job before `docker build` (`-x test` / `-DskipTests` only inside the image build).

---

## Next step (offer it, don't force it)

Once the image builds and the stack comes up (the `container-check` skill verifies that for real), the usual next steps are:

1. **A pipeline that builds and pushes this image on every commit** — the `erudio-cicd` plugin (`ci-github-actions`, `ci-azure-pipelines`, `ci-gitlab`, …), if you have it.
2. **Somewhere to run it** — the `erudio-infra` plugin plans the cloud infrastructure (registry, compute, database, secrets) and hands the pipeline the names it needs. It can also come *before* the pipeline.

Mention only the plugins visible in the session; if one isn't installed, say it exists as a separate plugin and what it would give. Offer, in one sentence, and let the developer choose.
