---
name: dev-backend
description: "Implement the backend stage of an approved GeekShopping story. Use for scoped changes to API endpoints, persistence, migrations, business logic, or backend configuration."
argument-hint: "[slug | docs/plans/stories/<slug>.md]"
---

# Implement the story backend

Read [STORY-CONTRACT.md](../implement-story/STORY-CONTRACT.md) first. Resolve the story and validate the prerequisites under that contract. Own only the `Implementação do Backend` row. If that row is `⚪`, tell the user in pt-BR, suggest the next applicable command with the slug, and end the turn without changing the story or application.

## Before coding

- Read the story's `Backend`, business rules and acceptance criteria, the relevant `docs/specs/backend/` files, the root and API `AGENTS.md`, and `geek-shopping-api/CLAUDE.md` if present.
- Load `erudio-spring-boot:code-organization`, `erudio-spring-boot:code-style`, and `erudio-spring-boot:spring-data-jpa` with the `Skill` tool in every applicable execution. Then load the decorators that cover the approved changes under the same `erudio-spring-boot` namespace:
  - `flyway-migrations` for schema or data migrations.
  - `exception-handling` and `bean-validation` for affected errors and validation.
  - `pagination` and `hateoas` for paginated or hypermedia representations.
  - `swagger` and `web-config` for affected endpoints, OpenAPI, or web configuration.
- If the host cannot invoke a required skill, read its full `plugins/erudio-spring-boot/skills/<name>/SKILL.md` and any references needed for the task. Apply the established GeekShopping conventions from the project files. Use these skills as implementation references for the existing API. Complete the reference loading before making any code changes.
- Read `docs/specs/backend/07-alinhamento-do-codigo-atual.md`, or `docs/specs/backend/alinhamento-do-codigo-atual.md` if the unnumbered filename is in use. Compare the affected area with the current code. If a documented divergence still applies, explain its impact and ask whether to align it now or leave it for a separate stage or story. End the turn until the user explicitly answers. If the decision changes approved scope or contracts, return to planning and approval before coding.

## Implement in order

Change production code only under `geek-shopping-api/`. Skip steps that the approved story does not need.

1. Add a new, sequential Flyway migration where needed. Never edit a migration that has already been applied. Keep DDL and DML in separate migrations as required by the API conventions.
2. Update the entity and persistence mappings.
3. Update the repository. Use `findById` and translate missing rows in the service. Never add or override a custom `getById`.
4. Define or update DTOs for the approved API contract.
5. Implement the service, using the project mapper, business rules, transaction boundaries, exceptions, and HATEOAS where the contract calls for it.
6. Implement the controller and its `*ControllerDocs` interface. Keep Swagger annotations and applicable method validation constraints on the interface.
7. Update configuration required by the approved change.

Leave test files to the test stages. Keep the frontend untouched. Do not start the API or run migrations against a running database during this stage.

## Verify and record

- From `geek-shopping-api/` with JDK 25, run `./mvnw -q clean package -DskipTests` or `.\mvnw.cmd -q clean package -DskipTests` in Windows PowerShell. Record the command, result, and that test execution was skipped. Packaging verifies the build only.
- Under the story's `Backend` section, add or update the `### Implementado` subsection. List the changed files and each implemented or changed endpoint with its HTTP method and path. Record when there was no endpoint change. Record packaging evidence and any remaining blocker or failed check.
- Run and record the contract's tech-debt pass before finalizing the row. Apply the alert protocol and use the real local timestamp when the state changes. Set only your row to `✅` after packaging and the required checks pass. Keep failures or external blockers in the state prescribed by the contract. Suggest the next applicable command with the slug.
