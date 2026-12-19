---
name: agent-code-review
description: "Delegate code review for an approved GeekShopping story and record findings about correctness, project conventions, or API compatibility."
argument-hint: "[slug | docs/plans/stories/<slug>.md]"
---

# Review the story code

Read [STORY-CONTRACT.md](../implement-story/STORY-CONTRACT.md) first, then follow the [shared review workflow](REVIEW-WORKFLOW.md).

- Own only `Agente de Code Review`.
- Resolve the story and its prerequisites. Identify story-scoped changes and applicable backend and frontend specs and skills.
- Delegate to the exact Codex custom agent `code-reviewer` through the shared review workflow.
- Record and finish the review as specified in the shared workflow. Suggest the next applicable command with the slug.
