---
name: agent-security-review
description: "Delegate defensive security review for a GeekShopping story and record verified risks with redacted evidence."
argument-hint: "[slug | docs/plans/stories/<slug>.md]"
---

# Review story security

Read [STORY-CONTRACT.md](../implement-story/STORY-CONTRACT.md) first, then follow the [shared review workflow](../agent-code-review/REVIEW-WORKFLOW.md).

- Own only `Agente de Review de Segurança`.
- Resolve the story and its prerequisites. Provide the scope and reference paths using Git filenames, without printing or embedding potential secret values from a diff, configuration, or logs.
- Delegate to the exact Codex custom agent `security-reviewer` through the shared review workflow.
- Check that all evidence is redacted before recording and finishing the review. Suggest the next applicable command with the slug.
