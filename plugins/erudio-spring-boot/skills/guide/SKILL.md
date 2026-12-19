---
name: guide
description: Explains what the erudio-spring-boot pack is for, how its skills group together, and which one to use for a given need — the "table of contents" for this plugin. Use when the developer asks what this plugin/pack does, what skills are installed, which skill to use for something, "explain this to me", "what can you do", or seems unsure where to start.
---

# erudio-spring-boot — guide

This skill does not generate any code — it only explains the pack. Unlike every other skill here, it does not need `code-organization`/`code-style` read first.

---

## What this plugin is

Spring Boot 4.1 / Java 25 backend skills, one topic per skill, all in a single validated "erudio" house style: flat-by-layer packages under `br.com.erudio`, no Lombok anywhere, explicit constructors/getters/setters, SLF4J logging, JWT auth done a specific way, one `ExceptionResponse`/`ProblemDetail` error contract, Flyway owning the schema. Describe the task in plain language or type `---
name: guide
description: Explains what the erudio-spring-boot pack is for, how its skills group together, and which one to use for a given need — the "table of contents" for this plugin. Use when the developer asks what this plugin/pack does, what skills are installed, which skill to use for something, "explain this to me", "what can you do", or seems unsure where to start.
---

# erudio-spring-boot — guide

This skill does not generate any code — it only explains the pack. Unlike every other skill here, it does not need `code-organization`/`code-style` read first.

---

## What this plugin is

Spring Boot 4.1 / Java 25 backend skills, one topic per skill, all in a single validated "erudio" house style: flat-by-layer packages under `br.com.erudio`, no Lombok anywhere, explicit constructors/getters/setters, SLF4J logging, JWT auth done a specific way, one `ExceptionResponse`/`ProblemDetail` error contract, Flyway owning the schema.  in Codex and select a skill from Erudio Spring Boot. The Kotlin version of this exact pack is a separate plugin, `erudio-spring-boot-kt`; mention it only if the developer is working in Kotlin.

---

## Where to start

**No project yet?** Start with `scaffold` — it asks the base questions (Java version, build tool, config file, language of user-facing text) plus, one at a time, whether to add persistence, Flyway, exception handling, web config, Swagger and Bean Validation (each defaults to "yes"; declining all of them gives a minimal empty API). It builds and verifies the project before handing off.

**Project already exists** (scaffolded here or brought from elsewhere)? Skip straight to `code-organization` — it runs a short one-time preferences questionnaire (comments, database, Swagger placement, mapper, injection style) and defines the package layout every other skill assumes, then go to whichever topic skill matches the task at hand.

---

## See what's actually installed

Before describing the skill list, check what is really present rather than reciting the reference table below from memory: list the sibling folders next to this one (this skill's own directory has others alongside it, one per topic) and read each `SKILL.md`'s frontmatter `description` line. Report *that* as the installed set. Confirm a skill is present before offering it.

---

## How the skills group together

- **Foundation, read by everything else:** `code-organization` (package layout, the shared preferences questionnaire), `code-style` (formatting, comments, logging).
- **Build the data layer:** `maven-config` (dependencies/build file), `spring-data-jpa` (entities, repositories, DTOs), `flyway-migrations` (schema as versioned SQL).
- **Make the API solid:** `exception-handling` (one error contract), `web-config` (CORS + JSON/XML/YAML), `bean-validation` (reject bad input with 400).
- **Document it:** `swagger` (springdoc/OpenAPI), and `swagger-advanced` for richer per-status examples.
- **Wrap up a new project:** `project-agents-md` generates the student project's own `AGENTS.md`.
- **security & richer APIs:** `authentication` (JWT), `hateoas`, `pagination`.
- **testing:** `testing` (unit, JUnit + Mockito), `integration-testing` (Testcontainers + REST Assured, a real database).
- **extra features:** `email`, `file-import-export`, `pdf-reports`, `file-upload-download`.
- **ops:** `docker-and-docker-compose`, `github-actions`, `kubernetes`.
- **Review and diagnosis:** `reviewer` for the Erudio conventions, `security` for defensive authentication, file handling, and CORS review, and `troubleshoot` for build and runtime failures.

---

## Quick lookup — "I want to…"

| The developer wants… | Skill |
|---|---|
| A brand-new project | `scaffold` |
| CRUD for an entity | `spring-data-jpa` |
| Schema migrations | `flyway-migrations` |
| Clean, consistent error responses | `exception-handling` |
| CORS, or XML/YAML besides JSON | `web-config` |
| API documentation | `swagger` (richer per-status docs: `swagger-advanced`) |
| Reject bad input with a 400 | `bean-validation` |
| A generated project `AGENTS.md` | `project-agents-md` |
| Login / JWT | `authentication` |
| HATEOAS links in responses | `hateoas` |
| Paged list endpoints | `pagination` |
| Unit tests | `testing` |
| Real integration tests against a database | `integration-testing` |
| Send email | `email` |
| Import/export XLSX or CSV | `file-import-export` |
| Generate PDF reports | `pdf-reports` |
| Upload/download files | `file-upload-download` |
| Dockerize the project | `docker-and-docker-compose` |
| A CI pipeline | `github-actions` |
| Deploy to Kubernetes | `kubernetes` |
| Review code against the course conventions | `reviewer` |
| Review authentication, file handling, or CORS | `security` |
| Diagnose a build, test, Docker, or CI failure | `troubleshoot` |

---

## Closing note

Plain language still works without this guide — each skill's own frontmatter description drives auto-matching, so a request like "add a Flyway migration for a new column" finds `flyway-migrations` on its own. Reach for this guide when the developer wants the whole map, isn't sure a skill for their need exists, or explicitly asks what the pack can do.
