---
name: agent-tech-debt
description: "Delegate an end-of-stage or standalone technical debt review for a GeekShopping story, file, or directory."
argument-hint: "[slug | story path | workspace file or directory]"
---

# Review technical debt

Read [STORY-CONTRACT.md](../implement-story/STORY-CONTRACT.md) first, then follow the [shared review workflow](../agent-code-review/REVIEW-WORKFLOW.md).

- Accept a story slug, an exact story path, or a workspace file or directory. With no argument, resolve the story according to the contract. When a skill invokes the mandatory end-of-stage pass, use its story, stage name, and paths changed in that stage. Approval is unnecessary for the read-only audit itself.
- In a standalone path review, use the resolved in-workspace target as the scope and return the result in the conversation. For a story or an end-of-stage pass, record the report and findings in the story. The status table never changes during this skill.
- Delegate to the exact Codex custom agent `tech-debt-reviewer` through the shared review workflow. Apply the alert protocol. This skill never starts another tech-debt pass.
- Suggest the next command from the story's status and the audit result. For an end-of-stage pass, return the outcome to the calling skill so it can finalize its own row and present the suggestion. For a standalone path, suggest a concrete follow-up tied to the findings.
