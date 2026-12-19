---
name: project-agents-md
description: Generates or updates the AGENTS.md of a Spring Boot project — verified commands, test prerequisites, runtime setup, non-obvious architecture, "do not clean up" settings, dependency-version policy, Docker/CI notes, and the saved erudio preferences block. Use after scaffolding a project, when a project has no AGENTS.md, or when behavior documented there changed.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) — Step 0 of `code-organization` produces the preferences block this skill stores.

# Project AGENTS.md — erudio style

Codex reads the project’s `AGENTS.md` for repository guidance. It should contain what a new developer could **not** learn from a quick look at the code: the commands that actually work, what the tests need, why a strange-looking setting must stay, and the decisions the project made. It is not a file listing, not a copy of the README and not marketing.

---

## When to run

- A project was just scaffolded and has no `AGENTS.md`.
- The project has one, but a feature changed how something works (new module, changed test setup, new CI stage, upgraded framework).
- Step 0 preferences were answered and the developer agreed to save them.

Never overwrite an existing `AGENTS.md` blindly: read it, keep what is still true, update what changed, add what is missing, and show the developer a summary of the changes before writing.

---

## Process

1. **Preferences.** Read the `## Erudio preferences` section in `AGENTS.md`, then check any missing values in an existing `CLAUDE.md`. Follow Step 0 of `code-organization` for preferences still needed.
2. **Inspect, don't guess.** Read `pom.xml`/`build.gradle`, `src/main/resources/application.yml` (or `application.properties`) and the test one, the migration folder, `Dockerfile`, `docker-compose.yml`, `.github/workflows/*`, the test base classes, any `Collections/` (Postman) folder, and the README for the run instructions. List what the project really has.
3. **Verify every command you are going to write.** Run it, or at least confirm the tool and the file it uses exist (`./mvnw -v` or `./gradlew -v`, the compose file, the Maven goal or Gradle task). A wrong command in `AGENTS.md` costs more than a missing one. Mark anything you could not verify as unverified instead of presenting it as fact.
4. **Draft the file** from the skeleton below, dropping the sections the project has nothing to say about.
5. **Show the developer** the draft (or the diff) and end the turn if you ask for approval. Write the file once the developer explicitly agrees. Never write secrets: passwords in `application.yml` defaults are fine to *mention exist*, real tokens are not.

---

## What belongs in it

| Include | Leave out |
|---|---|
| Exact commands (build, run, one test class, migrations, compose) | Anything `mvn -h`, `./gradlew tasks` or the code already says |
| What the tests need (Docker, a fixed port, network access) and which ones depend on order | File-by-file tours of the source tree |
| Environment variables and external services the app needs at runtime | The README's marketing text |
| Cross-cutting pieces that span files (entity↔DTO mapper, how HATEOAS links are added, where Swagger annotations live, how content types are negotiated, what the JWT filter does with a bad token, how errors are shaped) | Restating a class's own Javadoc |
| Settings that look removable but are load-bearing — with the **reason** | Style rules already in the skills and preferences |
| The dependency-version policy | Pinned version lists that go stale |
| Docker/CI facts that bit someone (image tags, runner quirks, ports) | Generic Docker/GitHub Actions tutorials |
| The preferences block | Secrets, tokens, personal data |

Keep it short enough to be read every session — around 100–200 lines. Prefer file paths (`src/main/resources/application.yml`) to descriptions, and explain **why**, not what.

---

## Skeleton

````markdown
# AGENTS.md

This file provides guidance to Codex when working with code in this repository.

## Overview
<Stack and versions (Spring Boot x.y / Java NN, Maven or Gradle), base package, what the app manages, and anything
about the project's history that changes how to read it (for example "upgraded from Boot 3 keeping the API contract").>

## Commands
Write only the block of the project's build tool, with the wrapper the project really has (`./mvnw` / `./gradlew`; on Windows `mvnw.cmd` / `gradlew.bat`), and verify each command before it goes in (Step 3).
```bash
./mvnw spring-boot:run                  # run the app (needs <database>, see Runtime setup)
./mvnw clean package -DskipTests        # build the jar
./mvnw test                             # everything (needs Docker)
./mvnw test -Dtest=SomeServiceTest      # one test class
docker compose up -d --build            # app + database (run "./mvnw clean package" first, the image copies target/*.jar)
```
```bash
./gradlew bootRun                                     # run the app (needs <database>, see Runtime setup)
./gradlew clean build -x test                         # build the jar
./gradlew cleanTest test                              # everything (needs Docker)
./gradlew cleanTest test --tests SomeServiceTest      # one test class
docker compose up -d --build                          # app + database (run "./gradlew clean build" first, the image copies build/libs/*.jar)
```

## Tests
<Which tests are pure unit tests and which start Testcontainers; the fixed test port; order-dependent suites
("run the whole class, not a single method"); anything skipped without network; cleanup rules.>

## Runtime setup
<Database, schema name, credentials for local use, environment variables (names only), upload directories,
seeded login used by tests, where Swagger UI is served.>

## Architecture
<Only the pieces that span several files and are not obvious from one file. Examples: mapper wrapper, HATEOAS link
methods that must be updated when a controller method changes, where Swagger annotations live, content negotiation,
security filter behavior, error shapes, factories that pick an implementation.>

## Settings that must stay
<Each item: the setting, and the failure you get without it. Examples: hibernate.check_nullability, the test
application.yml being a full copy of the main one, the surefire argLine, MySQL config override in the Testcontainers
container, fonts/properties needed by report generation on Linux.>

## Dependency versions
<Which versions come from the Spring Boot parent and which properties in the pom carry their own version. Policy:
resolve latest stable at creation time; never copy versions from another project.>

## Docker and CI
<Base image, compose services and ports, the CI workflow's stages and required secrets, runner or tool-version caveats.>

## Erudio preferences
- Comments in generated code: no
- Database: MySQL
- Swagger annotations: *ControllerDocs interface
- Build tool: Maven
- Java version: 25 (LTS)
- Configuration file: YAML
- Entity/DTO mapping: Dozer
- Dependency injection: field
````

Use the real answers in the last block — that section is what later sessions read instead of asking Step 0 again. Keep its exact heading and one line per preference, so any skill of the family can find it.

---

## Keeping it true

- When a change alters a documented command, a test prerequisite or a "must stay" setting, update `AGENTS.md` in the same change.
- When you touch a load-bearing setting, write down why in the file, not in a code comment (the default preference is no comments in code).
- If something in the file is no longer true, delete it — a wrong instruction is worse than none.

---

## Key rules

- Read before writing; never overwrite an existing `AGENTS.md` without showing the change.
- Every command in the file was run or confirmed to exist.
- Only non-obvious, cross-cutting, or load-bearing information — no file tours, no README copies.
- Explain the *why* of anything that looks removable.
- No secrets, no pinned version lists.
- The `## Erudio preferences` block keeps its exact heading and line format.
- **No Lombok** — deliberate choice, recorded once in the preferences and in the skills, not per project.
