---
name: dev-unit-tests
description: "Implement backend tests for an approved GeekShopping story. Use for Java business rules, service behavior, mappers, HATEOAS links, and custom repository queries."
argument-hint: "[slug | docs/plans/stories/<slug>.md]"
---

# Test the story backend

Read [STORY-CONTRACT.md](../implement-story/STORY-CONTRACT.md) first. Resolve the story, check its prerequisites, and own only `Implementação dos testes de Backend`. If the row is `⚪`, report that in pt-BR and suggest the next applicable command with the slug. Leave the story and test files as they are.

## Before writing tests

- Read the story's `Testes`, backend rules and acceptance criteria, the backend quality spec, and the applicable `AGENTS.md` and `CLAUDE.md` files. Read the production class and existing tests to establish what is already covered.
- Load `erudio-spring-boot:testing` and `erudio-spring-boot:code-style` with the `Skill` tool. If unavailable, read both full files at `plugins/erudio-spring-boot/skills/<name>/SKILL.md` and the references needed for the story. Apply GeekShopping's conventions, including top-level Java test classes.

## Implement the tests

- Use JUnit and Mockito for services, with `@InjectMocks` on the service and `@Mock` on its dependencies. Use deterministic `Mock<Entity>` fixture builders, such as `MockProduct`. Test one business rule from the story per test, asserting the result, domain exception, or required side effect.
- Assert HATEOAS link relations and expected URL suffixes where applicable, without tying tests to a local host or port. Test mapper behavior separately for the story's relevant fields, including rules about preserving or ignoring identifiers when applicable.
- Use `@DataJpaTest` only for custom repository methods annotated with `@Query`. Use the project's MySQL Testcontainers and Flyway conventions for those slices. Keep service and mapper tests independent of Spring and the database. Leave controller and exception handler coverage to the integration stage.
- Never change production code to make tests pass. Report the production defect with the failed test, expected result, observed result, and relevant code location. Never weaken, delete, skip, or quarantine a failing test to obtain a passing suite.

## Verify and record

- From `geek-shopping-api/` with JDK 25, run `./mvnw test` or `.\mvnw.cmd test` in Windows PowerShell. Inspect the reports to confirm that the relevant tests ran. A red suite or a skipped required test prevents a `✅`.
- Under the story's `Testes` section, record the backend cases, files, command, result, and any failures or skips. Run and record the tech-debt pass and follow the alert protocol before updating only your row with the real local timestamp when its state changes. Suggest the next applicable command or the action needed to resume.
