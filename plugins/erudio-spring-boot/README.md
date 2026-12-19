# erudio Spring Boot — Skills for Codex

This plugin teaches **Codex** (the AI coding assistant) how to build Spring Boot 4 REST APIs (Java 25) in the exact "erudio" style taught in the course: package layout, code style, security, testing, documentation — all of it. Once installed, you just ask Codex in plain English (or Portuguese, or any language) for what you want, and it follows these rules automatically.

You do not need to read any code inside this plugin. You do not need to open the `skills/` folder. You only need to know how to install it once, and then how to talk to Codex about it. That's the entire learning curve.

> Building the same APIs in Kotlin? There is a separate plugin, `erudio-spring-boot-kt`, with the same skills under the same names (commands look like `/erudio-spring-boot-kt:swagger`). Install whichever language you are working in — or both.

---

## Part 1 — What is a "skill", in one paragraph

A **skill** is a written set of instructions that teaches Codex a specific way of doing something — in this case, 28 Spring Boot development, review, and troubleshooting skills. When you type a request in Codex, it automatically recognizes which skill matches what you're asking for and follows it. You can also call a skill by its exact name if you want to be 100% sure which one is used. Both ways are explained below, with examples.

---

## Part 2 — Installing this plugin

Open a terminal in this package's `codex` folder with the Codex CLI installed, then run:

```sh
codex plugin marketplace add .
codex plugin add erudio-spring-boot@erudio-spring-boot-marketplace
codex plugin list --marketplace erudio-spring-boot-marketplace
```

After registering the marketplace, you can also restart the ChatGPT desktop app and install **Erudio Spring Boot** from its marketplace in the Codex plugin directory. [Local plugin installation](https://developers.openai.com/plugins/build/plugins#install-a-local-plugin-manually)

Start a new Codex session. Type `$` and select `guide` from Erudio Spring Boot.

---

## Part 3 — How to actually use it (this is the part you'll use every day)

There are two ways to ask Codex to use one of these skills. Both work equally well — use whichever feels natural.

### The first time, it asks you a few questions — once

The first time you use any skill of this plugin in a conversation, Codex asks a short list of questions about **how you want the project to look**, and then remembers the answers for every other skill:

| Question | Options (the first one is the default) |
|---|---|
| Comments in the generated code? | **No** / Yes |
| Which database? | **MySQL** / PostgreSQL / SQL Server / Oracle / MariaDB |
| Where do the Swagger annotations go? | **A separate `*ControllerDocs` interface** / directly on the controller (see the note below) |
| Which build tool? | **Maven** / Gradle |
| Which Java version? | **The latest LTS** / another LTS / any number (a non-LTS one gets a warning) |
| `application.yml` or `application.properties`? | **YAML** / properties |
| Entity ↔ DTO mapper? | **Dozer** / MapStruct |
| Dependency injection style? | **Field (`@Autowired`)** / constructor |

It then offers to save your answers in a `## Erudio preferences` section of your project's `AGENTS.md`, so the next conversation starts already knowing them. **Lombok is never used — it is not one of the options.**

Two honest notes about these choices:

- **Interface vs. Bean Validation.** When Swagger annotations live in a `*ControllerDocs` interface, the validation annotations (`@Valid`, `@Min`, …) must live in that same interface too — placing them on the controller's override breaks the whole controller at request time. Codex tells you this when you choose.
- **MySQL is the path the course walked end to end.** The other four databases are supported by the skills — driver, Flyway module, Testcontainers module, Docker image, SQL syntax — but they are paths the course did not build a whole project on, so read Codex's output on them with a bit more care. Maven and Gradle are both supported: `scaffold` creates either kind of project, and `maven-config`, `docker-and-docker-compose` and `github-actions` carry the Gradle equivalents (dependencies, Flyway plugin, Dockerfile, pipeline). Both build tools were run for real.

### Way 1 — Just describe what you want, in plain language

Codex reads your request and figures out, on its own, which skill(s) apply. You don't have to know any skill names for this to work. Example:

> "Create a CRUD for a `Book` entity (title, author, price, launch date), with a Flyway migration and Swagger documentation."

Codex will recognize this touches three different skills (`spring-data-jpa`, `flyway-migrations`, `swagger`) and apply all three automatically, in the correct style.

### Way 2 — Call the skill by its exact name

Type `$` in the Codex composer and select the skill from Erudio Spring Boot. For example, select `authentication` to use it for your request.

### The full list of skills in this package

Version 2.0.0 includes 25 development skills and three review and troubleshooting skills.

**Project setup and API fundamentals**

| Skill name | What it does, in plain words | Example prompt you can copy-paste |
|---|---|---|
| `guide` | Explains what this pack is for, how the skills group together, and which one to use for a given need — the "table of contents" for the whole pack. | "What does this plugin do, and which skill do I need to add JWT login?" |
| `scaffold` | Creates a brand-new Spring Boot project from scratch in the erudio style. **It asks** for the group and project name, the Java version (it suggests the latest LTS — if you pick a version that is not LTS it warns you that it is not a good idea for production), Maven or Gradle, and YAML (default) or `.properties` — then it asks which optional building blocks to include: persistence (Spring Data JPA + a database), Flyway migrations, exception handling, web config (CORS/content negotiation), Swagger/OpenAPI and Bean Validation, each on by default but easy to decline one at a time. It wires real code for whichever you keep (using a shared `Book` example), builds the project and runs its tests to prove it works. The application class is always `Startup`. | "Create a new Spring Boot project called library-api." |
| `code-organization` | Asks the questions above, then decides where every file goes in your project (folder layout) and the naming rules for classes. It is the foundation every other skill builds on. | "Explain the package structure this course uses." |
| `code-style` | The exact Java formatting rules used throughout the course (no Lombok, how to write `equals()`/`hashCode()`, logger style, etc.). Also mostly used automatically by the other skills. | "Review this class and fix its style to match the course convention." |
| `maven-config` | Sets up your project's `pom.xml` — dependencies, plugins, the test setup, and how to look up the latest versions. | "Set up the pom.xml for a new Spring Boot project with this course's dependencies." |
| `spring-data-jpa` | Creates entities, repositories, and DTOs — the core of any CRUD feature. | "Create a full CRUD for a `Book` entity: title, author, price, launch date." |
| `exception-handling` | Sets up how your API responds when something goes wrong (404s, 400s, custom errors), in one central place. | "Add proper exception handling for when a Book isn't found." |
| `flyway-migrations` | Writes the SQL migration files that create/change your database tables, in the syntax of the database you chose. | "Create the Flyway migration for the books table." |
| `web-config` | Configures CORS (which websites are allowed to call your API) and lets your API respond in JSON, XML, or YAML if you want more than one format. **It will ask you a yes/no question about this before doing anything** — just answer it. | "Set up web config for this project." |
| `swagger` | Adds interactive API documentation you can browse in a web page (Swagger UI). | "Add Swagger documentation to the Book endpoints." |
| `bean-validation` | Rejects bad input at the door: a request with a blank title gets a clear `400` message per field instead of a `500` from the database. | "Validate the Book request: title required, price positive." |
| `project-agents-md` | Writes the `AGENTS.md` file of your project (commands, test notes, your saved preferences) so Codex knows your project in every future session. | "Create the AGENTS.md for this project." |

**API features, testing and deployment**

| Skill name | What it does, in plain words | Example prompt you can copy-paste |
|---|---|---|
| `authentication` | Adds a full login system: JWT tokens, user accounts, password rules. | "Add JWT authentication to this project." |
| `hateoas` | Adds clickable "links" inside every API response (e.g. a Book response includes a link to "update this book"). | "Add HATEOAS links to the Book endpoints." |
| `pagination` | Splits long lists of results into pages (page 1, page 2, ...) instead of returning everything at once. Works together with `hateoas` — ask for both together. | "Add pagination to the list-all-books endpoint." |
| `testing` | Writes fast unit tests (no database, no Spring) for your services and mappers. | "Write unit tests for the Book service." |
| `integration-testing` | Writes full tests against a real database in a container and the running API. **It will ask which content types (JSON only, or also XML/YAML) the tests should cover** — just answer. Needs Docker. | "Write integration tests for the Book CRUD." |
| `email` | Adds the ability for your API to send emails (e.g. a welcome email, a password reset), with tests that never touch a real mail server. | "Add the ability to send a welcome email when a user signs up." |
| `file-import-export` | Lets your API import data from XLSX/CSV files and export data as XLSX/CSV. | "Add the ability to export the book list as an XLSX file." |
| `pdf-reports` | Generates PDF reports (JasperReports) that also work inside the packaged jar and the Docker image. | "Add a PDF report with the list of books." |
| `file-upload-download` | Upload and download of files, protected against malicious file names. | "Add file upload and download endpoints." |
| `docker-and-docker-compose` | Writes the `Dockerfile` and `docker-compose.yml` to run your app (and its database) inside containers. **It asks first whether you want a simple or a multi-stage Dockerfile.** | "Dockerize this project with its database." |
| `github-actions` | Sets up an automated pipeline on GitHub. **It asks how far you want it to go** (only build, tests, Docker image, push to Docker Hub). | "Set up a GitHub Actions pipeline for this project." |
| `kubernetes` | Writes the files needed to run your app on a Kubernetes cluster, with correct health checks. | "Create the Kubernetes manifests for this project." |
| `swagger-advanced` | A more polished version of `swagger` — realistic example responses, reusable annotations, better error documentation. Builds on top of `swagger`. **It will ask you two quick questions before generating anything** — just answer them. | "Improve the Swagger documentation with realistic examples for every error case." |

### Review and troubleshooting

These three skills read the project, run its existing build or tests when useful, and report findings. They leave project files intact.

| Skill name | Example prompt | What it does, in plain words |
|---|---|---|
| `reviewer` | just say "review my project against the course style" | Reads your project and lists every place it drifts from this course's documented rules (Lombok, error-response shape, JWT behavior, and more) — each one with the exact file and line, why it matters, and the fix. |
| `troubleshoot` | "my build is failing, help me figure out why" | Runs your actual build/test commands and matches the real error message against a list of known causes and fixes already documented in this plugin. |
| `security` | "do a security check on my login and file upload code" | A focused check of your authentication, file upload, and CORS code — it knows which erudio patterns are deliberate (so it won't wrongly flag them) and which are real problems. |

You can call any of them by name (as shown above) or just describe what you want ("check my project for issues") and Codex will pick the right one.

### A tip for building a whole project from scratch

If you're starting a brand-new project and want the "recommended order," just ask Codex exactly that:

> "I'm starting a new Spring Boot project for this course. Walk me through it step by step, in the recommended order, using these skills."

You do not need to memorize an order yourself — Codex already knows it.

---

## Common problems (read this before asking for help)

**The marketplace or plugin is missing**

Check `codex plugin marketplace list` for the marketplace and its folder. If a registration with the same name points elsewhere, use `codex plugin marketplace remove erudio-spring-boot-marketplace`, then register this package and install again.

**Skill suggestions are missing**

Check `codex plugin list --marketplace erudio-spring-boot-marketplace` for version `2.0.0` and confirm it is enabled. Start a new Codex session to use its skills.

**I want to change an answer I gave to the questions in Part 3**
Edit the `## Erudio preferences` section in your project's `AGENTS.md`, or just tell Codex "change the database to PostgreSQL" — it will update the section.

**I don't know which skill to use for what I'm trying to do**
Don't worry about it — just describe what you want in plain language (see "Way 1" in Part 3) and Codex will pick the right skill for you.
