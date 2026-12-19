---
name: agent-perf-review
description: "Delegate performance review for a GeekShopping story and record findings about database access, payloads, requests, rendering, or bundle cost."
argument-hint: "[slug | docs/plans/stories/<slug>.md]"
---

# Review story performance

Read [STORY-CONTRACT.md](../implement-story/STORY-CONTRACT.md) first, then follow the [shared review workflow](../agent-code-review/REVIEW-WORKFLOW.md).

- Own only `Agente de Review de Performance`.
- Resolve the story and its prerequisites. Include existing SQL, payload, cache, or rendering evidence when available.
- Delegate to the exact Codex custom agent `perf-reviewer` through the shared review workflow.
- Record and finish the review as specified in the shared workflow. Suggest the next applicable command with the slug.
