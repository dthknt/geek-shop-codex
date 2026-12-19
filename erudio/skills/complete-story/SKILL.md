---
name: complete-story
description: "Close a GeekShopping story after checking stage statuses, acceptance evidence, and open findings, obtaining explicit confirmation, and recommending the next story."
argument-hint: "[slug | docs/plans/stories/<slug>.md]"
---

# Close a GeekShopping story

Read [STORY-CONTRACT.md](../implement-story/STORY-CONTRACT.md) first. Resolve the story and own only `Plano Implementado`. Write to the user and the story in pt-BR. If the current version is already closed and its evidence is still valid, show the existing `Fechamento` and the next story without duplicating the record.

## Verify readiness to close

1. Check current approval and all ten preceding rows. Require a current, verified `✅` for every applicable stage and a justified `⚪` for any stage outside scope. Check the recorded evidence for skipped required checks, changed scope, and reviews superseded by later changes.
2. Map every criterion in `Critérios de aceite` to specific evidence that it passed on the current version. Use a test case and report, a documented verification with its observed result, or a link to equivalent evidence appropriate to the criterion. Distinguish passing evidence from a planned, skipped, failed, or unverified check.
3. Cross-check `Resultados dos reviews` and `Alertas e débitos técnicos`. Consolidate every open finding and debt with its identifier or location, severity, verdict, remaining impact, and next action. Include accepted debt and preexisting items with their recorded decisions. Keep findings visible when they are carried forward.
4. Run the contract's final tech-debt pass over the story, acceptance evidence, and scoped changes. Add its findings to the consolidation. Apply the high-severity alert protocol before any further closing work, including in Auto mode.

If anything prevents closure, list every known gap. Include the stage or criterion, its current state, what is needed, and the exact owner command with the slug. For an external dependency, include the action needed before retrying the command. Follow the contract's prerequisite question and wait for the user's explicit reply. Keep the closure row pending or blocked as the contract requires. Permission to proceed with an incomplete check does not close the story.

## Ask for confirmation

When the required stages and criteria are verified, present the acceptance-to-evidence mapping and the consolidated open findings. If any new, confirmed debt is eligible to be carried forward, identify each item and its trade-offs and obtain explicit acceptance for it. Show unresolved findings that require correction as closing gaps.

Ask whether to close the story using the Codex client's structured user-input tool when available, or in the turn's reply. An answer that agrees to close only covers the named debts when the user explicitly accepts them. End the turn after asking and wait for the explicit answer.

## Record closure and suggest the next story

After confirmation, re-read the story and verify that approval, evidence, and open findings still match what the user saw. If they changed materially, present the updated verification and obtain confirmation again. Otherwise, set only `Plano Implementado` to `✅` with the real local timestamp. Add or update the final `## Fechamento` section with the date, the confirmed plan version, the user's decision, a criterion-to-evidence table, and the open items and decisions carried forward. Preserve the original review and debt records.

Read `docs/plans/macroplano-geek-shopping.md` and the existing stories. Use `Ordem de entrega` and recorded dependencies to recommend the first unfinished, eligible story. Prefer an existing applicable story with its command. If none exists for the next feature, name the proposed feature and suggest `/erudio:implement-story` with that scope. If remaining work is blocked or the macroplan is covered, report that result without inventing another feature.
