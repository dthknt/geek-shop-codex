---
name: implement-story
description: "Plan or approve a GeekShopping feature story. Use when the user invokes erudio:implement-story, asks what to implement next, wants to turn an existing feature plan into a story, or asks to approve a saved story plan."
argument-hint: "[slug | docs/plans/stories/<slug>.md | aprovar <slug-ou-caminho>]"
---

# Plan a GeekShopping story

Read [STORY-CONTRACT.md](STORY-CONTRACT.md) before resolving an argument, drafting a story, or recording approval. Write the story and address the user in Brazilian Portuguese.

## Step 0 — Confirm scope in one round

For planning, ask all four questions below using the Codex client's structured user-input tool when available, or together in the turn's reply. Prefill or offer confirmation for details supplied in the prompt or an existing plan. Give meaningful options when known and allow a free-text answer.

1. Qual feature vamos implementar e qual resultado ela deve entregar?
2. Quais camadas são afetadas? Considere backend, frontend e os tipos de teste necessários.
3. Quais regras de negócio e critérios de aceite devem orientar a entrega?
4. O que fica fora desta história?

When several stories are open and no argument identifies one, also ask which story to use or whether to start a new one. An inline plan is input for scope confirmation. End the turn after asking and wait for an explicit reply. This round applies to drafting or revising the plan. A request solely to approve a saved version follows the approval procedure.

## Ground the story in the project

- Read `docs/plans/macroplano-geek-shopping.md`, the applicable documents under `docs/specs/`, and the related existing stories under `docs/plans/stories/`. Check the root and affected subprojects for `CLAUDE.md` and `AGENTS.md` and read the files that exist. Inspect the relevant application entry points when needed to establish the starting point.
- Resolve the destination using the contract. When starting a new story, derive a kebab-case slug from the confirmed feature. Reuse an existing story only when it is the intended target. Ask before choosing between matches or replacing unrelated content.
- Draft at feature level, about a 5 km view. Describe the goal, boundaries, rules with their sources, affected contracts and components, logical delivery order, and observable acceptance criteria. Put unknown or conflicting rules under `Pontos em aberto` with their effect on acceptance. Never invent a business rule or write application code, migrations, test code, or implementation snippets.

## Save and verify the plan

1. Start the file with the legend and table from the contract. Initialize entries at `⏳` or `⚪` with the current system timestamp. Use `⚪` only for stages outside this story and record each reason in `Escopo`. Include all required sections, with the currently known plan and empty review and alert sections ready to receive evidence.
2. Verify the path, exact row order, required sections, traceability of rules and criteria, and applicability decisions. Run the contract's tech-debt pass for `Planejamento`. Record its outcome and set the planning row to `✅` when verification passes and any high alert has been addressed or explicitly accepted where the contract permits it.
3. Present the saved file, the version reviewed, any open points, and a request for explicit approval of that version. End the turn and wait. The approval row stays pending while the user decides.

## Record explicit approval

- Resolve the story from the approval reply or from `aprovar <slug-or-path>`. Require explicit approval of the saved version presented to the user. A request to view or edit a plan, a prerequisite waiver, or silence cannot serve as approval.
- Confirm that the approved plan text matches the current copy and that the planning verification passes. If the plan changed after presentation, present the new version and ask again. Run the tech-debt pass for this step and follow its alert protocol.
- Record the user's approval and the approved version in `Contexto`, then update only `Plano aprovado` to `✅` with the current timestamp. Suggest the next applicable skill with the story slug. If that skill is unavailable in the current plugin installation, show it as a future stage.
