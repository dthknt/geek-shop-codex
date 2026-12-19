---
name: docker-kotlin-spring-boot
description: Dockerizing a Kotlin Spring Boot application in the erudio style — identical to the Java skill (same JVM, same base image, same Compose conventions) since the erudio Kotlin projects build with Maven, so the Dockerfile, the compose recipes and the CI build step are byte-for-byte the Java ones; Gradle is the only variation (bootJar, build/libs).
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md), [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md), and — most importantly — [`../docker-spring-boot/SKILL.md`](../docker-spring-boot/SKILL.md). This skill only documents the delta from that one; every Docker Compose recipe, the healthcheck/`service_healthy` pattern, the database table, the network/TZ/JDBC conventions and the Actuator probe notes there apply unchanged here.

# Dockerizing Kotlin + Spring Boot — erudio style

Kotlin Spring Boot runs on the same JVM and packages the same way as Java Spring Boot — a single executable fat jar. The erudio Kotlin projects are **Maven** projects (`pom.xml` with the `kotlin-maven-plugin`, sources in `src/main/kotlin`), so the jar is `target/*.jar` and everything in `docker-spring-boot` applies **without modification**: the simple Dockerfile, the multi-stage Dockerfile, `.dockerignore`, the compose files, the CI build command (`mvn clean package`).

```dockerfile
FROM eclipse-temurin:25-jdk
COPY target/*.jar app.jar
ENTRYPOINT ["java","-jar","/app.jar"]
```
The `Dockerfile` of a Kotlin project and of its Java twin are identical, byte for byte.

---

## The only variation: a Gradle project

If the project actually uses Gradle (`build.gradle.kts` — check before assuming), only the build command and the jar location change:

| | Maven (the erudio Kotlin projects) | Gradle |
|---|---|---|
| Build command | `mvn clean package` | `./gradlew bootJar` (or `./gradlew build`) |
| Output path | `target/*.jar` | `build/libs/*.jar` |

```dockerfile
FROM eclipse-temurin:25-jdk
COPY build/libs/*.jar app.jar
ENTRYPOINT ["java","-jar","/app.jar"]
```
In the multi-stage variant the build stage runs `gradle bootJar` on a Gradle image and copies `build/libs/*.jar`. In CI: `chmod +x gradlew && ./gradlew bootJar -x test` (git does not always preserve the execute bit of the wrapper). Gradle is not the course's path — translate and test it.

---

## Docker Compose, networking, JDBC, health checks

No changes: the recipes from `docker-spring-boot` (single-app + database with healthcheck and `condition: service_healthy`, the five databases, microservices topology, host-machine database), `erudio-network`, `TZ`, the JDBC URLs, and the Actuator probe endpoints (`/actuator/health/readiness`, `/actuator/health/liveness`) describe the *runtime*, not the source language.

## GitHub Actions

The same steps as Java (`setup-java`, `mvn clean package` — which runs every test, including the Testcontainers ones, so the runner needs Docker — then the image build). Everything after the jar exists is identical.

---

## Key rules

- Treat this as the Java skill; never re-derive the Dockerfile/Compose/Kubernetes patterns from scratch.
- The erudio Kotlin projects use Maven: `target/*.jar`, `mvn clean package`. Confirm the build tool before writing the `COPY` line; only a Gradle project uses `build/libs/`.
- Do not skip the tests in the image build stage silently: run them in the CI job before `docker build` (`-DskipTests` only inside the image build).

---

## Next step (offer it, don't force it)

Once the image builds and the stack comes up (the `container-check` skill verifies that for real), the usual next steps are:

1. **A pipeline that builds and pushes this image on every commit** — the `erudio-cicd` plugin (`ci-github-actions`, `ci-azure-pipelines`, `ci-gitlab`, …), if you have it.
2. **Somewhere to run it** — the `erudio-infra` plugin plans the cloud infrastructure (registry, compute, database, secrets) and hands the pipeline the names it needs. It can also come *before* the pipeline.

Mention only the plugins visible in the session; if one isn't installed, say it exists as a separate plugin and what it would give. Offer, in one sentence, and let the developer choose.
