---
name: dev-frontend
description: "Implement the frontend stage of an approved GeekShopping story. Use for scoped storefront changes that consume the API contract or add models, data adapters, hooks, state, components, or routes."
argument-hint: "[slug | docs/plans/stories/<slug>.md]"
---

# Implement the story frontend

Read [STORY-CONTRACT.md](../implement-story/STORY-CONTRACT.md) first. Resolve the story and validate the prerequisites under that contract. Own only the `Implementação do Frontend` row. If that row is `⚪`, tell the user in pt-BR, suggest the next applicable command with the slug, and end the turn without changing the story or application.

## Before coding

- Read the story's `Frontend`, business rules and acceptance criteria, the relevant `docs/specs/frontend/` files, the root and frontend `AGENTS.md`, and `geek-shopping-front/CLAUDE.md` if present. Read the relevant installed Next.js guides under `geek-shopping-front/node_modules/next/dist/docs/` as required by the frontend's instructions.
- With the `Skill` tool, load `erudio-frontend:scaffold`, `erudio-frontend:visual-identity`, and the project's `geek-shopping-app-visual-identity` before any code changes. In this checkout, the project skill is available as `geeksh-visual`. Use this registered name if the requested one is unavailable.
- If the host cannot invoke a required skill, read its full `SKILL.md` and the relevant references. The plugin skills are at `plugins/erudio-frontend/skills/<name>/SKILL.md`, and the current project identity is at `geek-shopping-front/.agents/skills/geeksh-visual/SKILL.md`. Apply the architecture and design guidance to the existing storefront. Keep bootstrap, rebranding, and development-server instructions from those references outside this stage's scope.
- Confirm the real API contract by reading the relevant backend controllers, DTOs, and `*ControllerDocs` interfaces where present. Compare routes, methods, fields, response shapes, pagination, and errors with the approved story. Keep all backend access read-only. If the needed contract is missing or conflicts with the approved plan, document the gap, ask how to proceed under the shared contract, and end the turn.

## Implement in order

Change production files only under `geek-shopping-front/`. Use the approved story's scope to decide which layers need work.

1. Define models for the confirmed request and response shapes under `app/core/models/`.
2. Implement the service under `app/core/api/`. Reuse the shared HTTP client and `ApiError`. Adapt HAL at the service boundary where the endpoint returns HAL, preserving relevant links and pagination metadata. Preserve the legacy array shape where the existing contract requires it.
3. Add query, mutation, and state facade hooks under `hooks/`.
4. Add or update a store under `app/store/modules/` only for shared state required by the story. Expose its state and actions to features through facade hooks.
5. Compose feature components and reusable UI. Handle all three states for affected data-driven flows: loading, empty, and error. Use `react-icons/fa` for in-scope icon additions, retaining the existing icon implementation outside the story. Keep the zero-radius tokens for controls and panels, the MultiShop footer attribution, and its bundled license.
6. Keep route pages thin and delegate screen composition to features.

Keep dependencies flowing from pages to features, then to UI and hooks, and from hooks to services or stores. Shared UI accepts data and callbacks through props. Models and services stay independent of feature UI. Never change backend files or start a development server without an explicit user request or confirmation. If browser verification needs that server, ask and end the turn before starting it.

## Verify and record

- From `geek-shopping-front/`, run `npm run typecheck` (the project's route type generation and `tsc --noEmit`), `npm run lint`, and `npm run build`. Leave test implementation to the frontend test stage.
- Record changed files, routes, API contract checks, loading/empty/error behavior, and command results under `Frontend` in the story. Identify any browser checks still outstanding.
- Run and record the contract's tech-debt pass before finalizing the row. Apply the alert protocol and use the real local timestamp when the state changes. Set only your row to `✅` after the required checks pass. Keep failures or external blockers in the state prescribed by the contract. Suggest the next applicable command with the slug.
