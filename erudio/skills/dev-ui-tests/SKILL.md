---
name: dev-ui-tests
description: "Implement frontend tests for an approved GeekShopping story. Use for API adapters, hooks, stores, and observable component behavior in Vitest and Testing Library."
argument-hint: "[slug | docs/plans/stories/<slug>.md]"
---

# Test the story frontend

Read [STORY-CONTRACT.md](../implement-story/STORY-CONTRACT.md) first. Resolve the story, check its prerequisites, and own only `Implementação dos testes de Frontend`. If the row is `⚪`, report that in pt-BR and suggest the next applicable command with the slug. Leave the story and test files as they are.

## Before writing tests

- Read the story's `Testes`, frontend acceptance criteria, frontend quality and API contract specs, and applicable `AGENTS.md` and `CLAUDE.md` files. Read the code under test and existing fixtures. Check DTO and response examples for the affected API operations.
- Load `erudio-frontend:scaffold` with the `Skill` tool. If unavailable, read `plugins/erudio-frontend/skills/scaffold/SKILL.md`. Use its test and data-layer guidance as a reference within the current app.

## Implement the tests

Use Vitest and Testing Library. Place `*.test.ts` and `*.test.tsx` in `__test__/` directories next to the code they cover. Use contract-based fixtures and reset mocked responses and shared state between tests.

- **Services.** Cover HAL with and without `_embedded`, preserving applicable links and page metadata. Test error normalization to the shared `ApiError`, including the applicable response and transport cases. Verify handling of the `Location` header on creation when the operation uses it.
- **Hooks.** Verify that query keys distinguish the relevant filters and that changing filters resets the active page. Use a fresh query client per test when exercising cached behavior.
- **Stores.** Cover the state transitions exercised by the story and verify initial state and reset behavior where supported.
- **New components.** Exercise all three states in the new data-driven components or their owning feature when a presentational component receives its state from the feature. Cover loading, empty, and error states through visible behavior rather than component internals.
- Never change production code to make tests pass. Report the production defect with the failed test, expected result, observed result, and relevant code location. Never weaken, delete, skip, or quarantine a failing test to obtain a passing suite.

## Verify and record

- From `geek-shopping-front/`, run `npm test` (`vitest run`), `npm run typecheck` (including `tsc --noEmit`), and `npm run lint`. Never start the development server in this skill. A red suite or a skipped required test prevents a `✅`.
- Under the story's `Testes` section, record the frontend cases, files, commands, results, and any failures or skips. Run and record the tech-debt pass and follow the alert protocol before updating only your row with the real local timestamp when its state changes. Suggest the next applicable command or the action needed to resume.
