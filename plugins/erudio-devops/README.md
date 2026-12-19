# erudio DevOps — Docker & Kubernetes Skills for Codex

This plugin teaches **Codex** (the AI coding assistant) Docker, Docker Compose and Kubernetes — both the general concepts and how to apply them to a real app, across nine different tech stacks, plus broader ecosystem tooling (converting Compose to Kubernetes, a private registry, running local AI with Ollama/Docker Model Runner, building an MCP server). Once installed, you just ask Codex in plain English (or Portuguese, or any language) for what you want, and it follows these rules automatically.

**Unlike some of the other erudio plugins, this one has no "Premium" tier** — everything in this package is available to you from the moment you install it. There is nothing to unlock later.

You do not need to read any code inside this plugin. You do not need to open the `skills/` folder. You only need to know how to install it once, and then how to talk to Codex about it. That's the entire learning curve.

---

## Part 1 — What is a "skill", in one paragraph

A **skill** is a written set of instructions that teaches Codex a specific way of doing something — in this case, 19 Docker/Kubernetes skills. When you type a request in Codex, it automatically recognizes which skill matches what you're asking for and follows it. You can also call a skill by its exact name if you want to be 100% sure which one is used. Both ways are explained below, with examples.

---

## Part 2 — Installing this plugin

### Step 1 — Open the `erudio-devops/codex` folder in a terminal

Use a terminal with the Codex CLI installed. The folder should contain `.agents/plugins/marketplace.json` and `plugins/erudio-devops`. [Codex CLI documentation](https://learn.chatgpt.com/docs/cli/reference)

### Step 2 — Register the local marketplace

```sh
codex plugin marketplace add .
```

### Step 3 — Install the plugin

```sh
codex plugin add erudio-devops@erudio-devops-marketplace
```

To install through the ChatGPT desktop app, restart the app after registering the marketplace, then open the Codex plugin directory and select the plugin from the **Erudio DevOps** marketplace. [Local plugin installation](https://developers.openai.com/plugins/build/plugins#install-a-local-plugin-manually)

### Step 4 — Confirm it worked

```sh
codex plugin list --marketplace erudio-devops-marketplace
```

Start a new Codex session in the project you want to work on. Type `$` in the composer and select `guide` from Erudio DevOps.

---

## Part 3 — How to actually use it (this is the part you'll use every day)

There are two ways to ask Codex to use one of these skills. Both work equally well — use whichever feels natural.

### Way 1 — Just describe what you want, in plain language

Codex reads your request and figures out, on its own, which skill(s) apply. You don't have to know any skill names for this to work. Example:

> "Dockerize this Spring Boot project together with its MySQL database, using Docker Compose."

### Way 2 — Call the skill by its exact name

Type `$` in the Codex composer and select the skill from Erudio DevOps. For example, choose `docker-fundamentals` to use it for your request.

### The full list of skills in this package

Everything below is available to you right now — there is no locked/Premium tier in this plugin.

| Skill name | What it does, in plain words | Example prompt you can copy-paste |
|---|---|---|
| `guide` | Explains what this pack is for, how the skills group together, and which one to use for a given need — the "table of contents" for the whole pack. | "What does this plugin do, and which skill do I need to dockerize a Next.js app?" |
| `docker-fundamentals` | Teaches the general concepts: what an image is, what a container is, how to write a `Dockerfile`, how to build and run it. Not tied to any specific tech stack — the basics that apply everywhere. | "Explain what a Dockerfile is and write a basic one for a simple app." |
| `docker-compose-fundamentals` | The general concepts of Docker Compose: running several containers together (e.g. your app + its database), networks, volumes, environment variables. | "Explain Docker Compose and set up a basic docker-compose.yml with an app and a database." |
| `kubernetes-fundamentals` | The general concepts of Kubernetes: Pods, Deployments, Services, ConfigMaps — plus a ready-to-adapt manifest pattern. | "Explain Kubernetes Deployments and Services, then create a basic manifest for my app." |
| `docker-spring-boot` | Dockerizes a **Java Spring Boot** project specifically — single app, or a full microservices setup. | "Dockerize this Spring Boot project and its database with Docker Compose." |
| `docker-kotlin-spring-boot` | The same as above, but for a **Kotlin + Spring Boot** project (Maven, like the course projects; Gradle only as a short variation). | "Dockerize this Kotlin Spring Boot project built with Maven." |
| `docker-groovy-spring-boot` | The same as above, but for a **Groovy + Spring Boot** project (Gradle by default here, Maven as a supported variant). | "Dockerize this Groovy Spring Boot project built with Gradle." |
| `docker-aspnet` | Dockerizes an **ASP.NET** project specifically, including its SQL Server database. | "Dockerize this ASP.NET project with its SQL Server database." |
| `docker-nodejs-react` | Dockerizes a project with a **Node.js backend + a separate React frontend** — two images, the frontend served via nginx. | "Dockerize this Node.js API and its React frontend as two separate images." |
| `docker-nextjs` | Dockerizes a **Next.js** frontend project specifically. | "Dockerize this Next.js project." |
| `docker-python-fastapi` | Dockerizes a **FastAPI (Python)** project specifically — `uv`-based multi-stage build, a one-shot `migrate` service instead of startup migration. | "Dockerize this FastAPI project and its MySQL database with Docker Compose." |
| `docker-go-gin` | Dockerizes a **Go/Gin** project specifically — the smallest image in the plugin (a static binary on `distroless/static:nonroot`), the binary's own `healthcheck` subcommand as the container probe. | "Dockerize this Go/Gin project and its MySQL database with Docker Compose." |
| `docker-node-nestjs` | Dockerizes a **NestJS/Fastify** project specifically (not the Express + React stack of `docker-nodejs-react`) — `node:24-slim`, `npm prune --omit=dev`, a fetch-based `HEALTHCHECK`. | "Dockerize this NestJS project and its MySQL database with Docker Compose." |
| `compose-bridge` | Converts a `docker-compose.yml` into Kubernetes manifests (Deployment/Service/ConfigMap/PVC) plus a Kustomize base+overlay layout — and tells you exactly what the generated output gets wrong, so you review it instead of deploying blindly. | "Convert this docker-compose.yml to Kubernetes manifests with Compose Bridge, and flag anything I need to double-check." |
| `docker-private-registry` | Runs your own private Docker registry with TLS and basic-auth via Docker Compose, including the one-shot container pattern that generates the credentials file before the registry starts. | "Set up a private Docker registry with TLS and a username/password, using Docker Compose." |
| `docker-ollama` | Runs Ollama + an Open WebUI chat interface locally in Docker, with an optional GPU reservation (and the one-line change to go CPU-only). | "Set up Ollama with a chat UI in Docker Compose, with GPU support." |
| `docker-model-runner` | Wires an Open WebUI chat interface to Docker Desktop's own Model Runner engine instead of Ollama — a different integration shape (the model engine runs on the host, not as its own container). | "Connect Open WebUI to Docker Model Runner instead of Ollama." |
| `container-check` | Builds the image, starts the stack, and checks the expected health mechanism. | "Verify that this Docker Compose stack starts and responds." |
| `mcp-server-spring-ai` | Builds an MCP server with Spring AI (`@Tool`-annotated methods) and dockerizes it for Codex or the Docker MCP Toolkit/Catalog — including the STDIO transport gotcha that silently breaks everything if you miss it. | "Build an MCP server with Spring AI that exposes a tool to list courses, and dockerize it." |

### A tip if you're not sure which one applies to your project

Just tell Codex your tech stack and what you want to do — it will pick the matching skill for you:

> "I have a Kotlin + Spring Boot project built with Maven. I want to run it and its Postgres database with Docker Compose."

### Container verification

The `container-check` skill builds your image, starts the stack, and checks the health mechanism for the stack it detects. It reports the result and leaves project files intact.

Select `container-check` from Erudio DevOps using `$`, or ask "Does my container actually come up healthy?" Use it after a `docker-*` skill generates your Dockerfile or Compose file, or to diagnose a stack that fails to start.

---

## Common problems (read this before asking for help)

**The marketplace or plugin is missing**
Check that `codex plugin marketplace list` shows `erudio-devops-marketplace` at the `erudio-devops/codex` path. If you moved the folder, remove the old registration with `codex plugin marketplace remove erudio-devops-marketplace` and repeat Steps 2–3 from the new path.

**Skill suggestions are missing**
Confirm the plugin is installed and enabled with `codex plugin list --marketplace erudio-devops-marketplace`, then start a new Codex session.

**I don't know which skill to use for what I'm trying to do**
Don't worry about it — just describe your tech stack and what you want in plain language (see "Way 1" in Part 3) and Codex will pick the right skill for you.

**I also want CI/CD pipelines (GitHub Actions, Jenkins, etc.)**
That's a separate, independent plugin called `erudio-cicd` — it's sold and installed separately. This plugin (`erudio-devops`) only covers Docker/Docker Compose/Kubernetes.
