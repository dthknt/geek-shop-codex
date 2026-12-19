---
name: guide
description: Explains what the erudio-devops pack is for, how its skills group together, and which one to use for a given need — the "table of contents" for this plugin. Use when the developer asks what this plugin/pack does, what skills are installed, which skill to use for something, "explain this to me", "what can you do", or seems unsure where to start.
---

# erudio-devops — guide

This skill does not generate any code — it only explains the pack.

---

## What this plugin is

Docker, Docker Compose and Kubernetes skills, **not tied to any single backend or frontend course** — stack-agnostic fundamentals, dockerizing real apps across nine stacks (Spring Boot, Kotlin+Spring Boot, Groovy+Spring Boot, ASP.NET, Node.js+React, Next.js, FastAPI/Python, Go/Gin, NestJS/Fastify), plus five skills on broader Docker/Kubernetes ecosystem tooling (Compose Bridge, a private registry, Ollama, Docker Model Runner, an MCP server with Spring AI). Built for the standalone Docker/Kubernetes course line; content for Spring Boot, ASP.NET, Next.js, FastAPI, Go and NestJS is reused from the language-specific plugins where the stack overlaps, kept in sync by hand rather than duplicated independently. This plugin containerizes the *application* — a sibling plugin, `erudio-dev-environments`, runs what the application *talks to* (databases, brokers, mail catchers) and is worth mentioning if the developer's next question is about a database or message broker in Docker rather than the app itself.

---

## Where to start

There is no single project this plugin scaffolds — it has no fixed starting point. Start with whichever `*-fundamentals` skill matches the concept the developer needs first (`docker-fundamentals` for images/containers, `docker-compose-fundamentals` for multi-service setups, `kubernetes-fundamentals` for Deployments/Services), then move to the stack-specific `docker-<stack>` skill once there is a real application to containerize.

---

## See what's actually installed

Before describing the skill list, check what is really present rather than reciting the reference table below from memory: list the sibling folders next to this one (this skill's own directory has others alongside it, one per topic) and read each `SKILL.md`'s frontmatter `description` line. This plugin ships as a single package (no Core/Premium split), so the live-read should normally show everything below — flag it if it doesn't.

---

## How the skills group together

- **Fundamentals (stack-agnostic, read first):** `docker-fundamentals`, `docker-compose-fundamentals`, `kubernetes-fundamentals`.
- **Dockerizing a real application, by stack:** `docker-spring-boot` (Java), `docker-kotlin-spring-boot` (a thin delta on top of the Java one — only the build tool/output path differ), `docker-groovy-spring-boot` (another thin delta on the Java one — Gradle is the default here instead of Maven, plus one "single jar" rule), `docker-aspnet`, `docker-nodejs-react` (separate backend + frontend images — Express + Knex + React, **not** the same stack as `docker-node-nestjs`), `docker-nextjs` (2-stage build, needs `output: 'standalone'`), `docker-python-fastapi` (independent — uv-based multi-stage build, a one-shot `migrate` service instead of app-side startup migration, no Actuator-equivalent health endpoint), `docker-go-gin` (independent — a static `CGO_ENABLED=0` binary on `distroless/static:nonroot`, the smallest image in the plugin, `HEALTHCHECK` is the binary's own subcommand), `docker-node-nestjs` (independent — `node:24-slim`, `HEALTHCHECK` via `node -e fetch(...)`, a self-contained NestJS/Fastify backend with no separate frontend image).
- **Docker/Kubernetes ecosystem tooling, beyond dockerizing one app:** `compose-bridge` (converting a `docker-compose.yml` into Kubernetes manifests + a Kustomize overlay, and why the generated output always needs a manual review pass), `docker-private-registry` (a self-hosted registry with TLS + htpasswd auth via Compose).
- **Container verification:** `container-check` builds the image, starts the stack, and checks the stack-specific health mechanism.
- **Docker and AI:** `docker-ollama` (Ollama + Open WebUI, fully containerized, optional GPU reservation), `docker-model-runner` (Open WebUI wired to Docker Desktop's own host-managed model engine instead — a structurally different integration than Ollama's), `mcp-server-spring-ai` (building and dockerizing your own MCP server with Spring AI, for Codex or the Docker MCP Toolkit/Catalog — the STDIO transport's banner/logging gotcha is the one mistake that silently breaks everything here).

`kubernetes-fundamentals` deliberately does not give the exact health-probe path or connection-string format — it defers that to whichever `docker-*` skill matches the project's stack.

---

## Quick lookup — "I want to…"

| The developer wants… | Skill |
|---|---|
| To understand images vs. containers, Dockerfile instructions | `docker-fundamentals` |
| To understand services, networks, volumes in Compose | `docker-compose-fundamentals` |
| To understand Pods/ReplicaSets/Deployments/Services | `kubernetes-fundamentals` |
| To dockerize a Spring Boot (Java) app | `docker-spring-boot` |
| To dockerize a Kotlin+Spring Boot app | `docker-kotlin-spring-boot` |
| To dockerize a Groovy+Spring Boot app | `docker-groovy-spring-boot` |
| To dockerize an ASP.NET app | `docker-aspnet` |
| To dockerize a Node.js + React app | `docker-nodejs-react` |
| To dockerize a Next.js app | `docker-nextjs` |
| To dockerize a FastAPI (Python) app | `docker-python-fastapi` |
| To dockerize a Go/Gin app | `docker-go-gin` |
| To dockerize a NestJS/Fastify app | `docker-node-nestjs` |
| To convert a `docker-compose.yml` into Kubernetes manifests | `compose-bridge` |
| To run a self-hosted Docker registry with TLS/auth | `docker-private-registry` |
| To run Ollama + a chat UI locally in Docker | `docker-ollama` |
| To wire a chat UI to Docker Desktop's own Model Runner instead of Ollama | `docker-model-runner` |
| To build/dockerize an MCP server for Codex or the Docker MCP Toolkit | `mcp-server-spring-ai` |
| To verify that a built container or Compose stack starts and responds | `container-check` |
| To run a database/broker/mail catcher in Docker for development | not this plugin — see `erudio-dev-environments` if installed |

---

## Closing note

Plain language still works without this guide — each skill's own frontmatter description drives auto-matching, so a request like "write a Dockerfile for this Spring Boot app" finds `docker-spring-boot` on its own. Reach for this guide when the developer wants the whole map, isn't sure a skill for their need exists, or explicitly asks what the pack can do.
