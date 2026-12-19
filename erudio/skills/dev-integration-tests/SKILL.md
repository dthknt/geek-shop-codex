---
name: dev-integration-tests
description: "Implement integration tests for an approved GeekShopping story. Use for full HTTP flows with MySQL Testcontainers, REST Assured, and applicable storefront-to-API acceptance journeys."
argument-hint: "[slug | docs/plans/stories/<slug>.md]"
---

# Test the story in integration

Read [STORY-CONTRACT.md](../implement-story/STORY-CONTRACT.md) first. Resolve the story, check its prerequisites, and own only `Implementação dos testes de Integração`. If the row is `⚪`, report that in pt-BR and suggest the next applicable command with the slug. Leave the story and test files as they are.

## Before writing tests

- Read the story's `Testes`, integration acceptance criteria, relevant API contract and testing specs, and applicable `AGENTS.md` and `CLAUDE.md` files. Inspect test infrastructure and existing fixtures before adding new ones.
- Load `erudio-spring-boot:integration-testing` using the `Skill` tool. If unavailable, read `plugins/erudio-spring-boot/skills/integration-testing/SKILL.md` and its relevant references. Apply the project's JSON contract and test isolation conventions.
- Run `docker info` before editing tests or starting the test environment. If Docker is unavailable, record the reason under `Testes`, run the contract's blocked-stage tech-debt pass over available evidence, set only your row to `🚧`, and add the blocker line below the table. Tell the user to restore Docker access and suggest retrying this skill with the same slug. End the turn without editing tests or running the suite.

## Implement the tests

- Use a full Spring Boot test context and REST Assured against the real HTTP endpoints, backed by MySQL 8.4 from Testcontainers and the project's Flyway migrations. Use the container database exclusively. Add only test-scoped dependencies or isolated test configuration required by the approved scenarios.
- For an applicable CRUD resource, verify create, read, update, and delete in that order within a self-contained scenario, using the identifier or `Location` returned by creation. Keep other scenarios independently runnable without shared mutable state or order dependencies between tests.
- Verify the story's applicable error paths, including `400` for invalid input, `404` for missing resources, and `409` for conflicts defined by the contract. Verify filters and pagination with deterministic fixture values and sorting and assert the relevant response bodies, statuses, headers, links, and page metadata.
- Create and clean up data owned by each scenario or suite. Use Flyway for the schema, and avoid assertions that depend on volatile seeds, fixed generated IDs, counts of shared records, or the local development database.
- Cover persistence or migration acceptance criteria in isolation where the story requires them. For an approved storefront-to-API journey, also use Playwright against the real storefront and API with a disposable MySQL database, as defined by the Erudio project plan. Keep the browser journey distinct from the REST Assured coverage.
- Never change production code to make tests pass. Report the production defect with the failed test, expected result, observed result, and relevant code location. Never weaken, delete, skip, or quarantine a failing test to obtain a passing suite.

## Verify and record

- From `geek-shopping-api/` with JDK 25, run `./mvnw test` or `.\mvnw.cmd test` in Windows PowerShell. Inspect the reports to confirm that the required container-backed tests actually ran. When the story includes a Playwright journey, run the project's `npm run test:e2e` from the frontend and confirm that the required cases ran against the isolated environment. A red suite or a skipped required test prevents a `✅`.
- Under the story's `Testes` section, record the Docker preflight, integration scenarios, files, commands, results, and any failures or skips. Run and record the tech-debt pass and follow the alert protocol before updating only your row with the real local timestamp when its state changes. Suggest the next applicable command or the action needed to resume.
