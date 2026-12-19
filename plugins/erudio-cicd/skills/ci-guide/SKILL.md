---
name: ci-guide
description: Explains what the erudio-cicd pack is for, how its skills group together, and which one to use for a given need — the "table of contents" for this plugin. Use when the developer asks what this plugin/pack does, what skills are installed, which skill to use for something, "explain this to me", "what can you do", or seems unsure where to start.
---

# erudio-cicd — guide

This skill does not generate any code — it only explains the pack.

---

## What this plugin is

Erudio CI/CD Core for Codex provides pipeline fundamentals and recipes for GitHub Actions and GitLab CI. Both platforms cover Java/Kotlin and .NET and include Kubernetes and non-Kubernetes deploy targets. You can install this plugin independently of `erudio-devops`.

When the pipeline scope is unclear, the platform skills ask which stages to include (build and test, image build, registry push, or deploy) and wait for the developer's explicit reply. They finish with the secrets and variables to configure, how to trigger the first run, and how to verify the result.

---

## Where to start

There is no single project this plugin scaffolds — it has no fixed starting point. Start with `ci-fundamentals` for the shared pipeline shape (CI-vs-CD trigger convention, secrets handling, the dual-tag image convention, the readiness-wait principle, and the interactive-question/next-steps-checklist pattern every platform skill follows), then move to the platform skill that matches where the developer's pipeline actually needs to run.

---

## See what's actually installed

Use the parent directory of this skill folder to discover the bundled skills. Read the frontmatter descriptions of the `SKILL.md` files in those sibling folders before reporting the installed set.

---

## How the skills group together

- **Foundation, read by every platform skill:** `ci-fundamentals`.
- **Core platforms:** `ci-github-actions`, `ci-gitlab`.
- 🔒 **Premium platforms:** `ci-azure-pipelines`, `ci-jenkins`, `ci-aws`, `ci-gcp`, `ci-oci`, `ci-bitbucket`.

Every platform skill states exactly which environment variables/secrets to configure on that platform, by name, and every one supports both a Kubernetes deploy target (generic `kubectl`, or the platform's own managed-Kubernetes service) and a non-Kubernetes one (the platform's own PaaS/VM deploy path).

---

## If the developer doesn't have Premium yet

**Core** (4 skills, including this one) covers the pipeline fundamentals plus GitHub Actions and GitLab CI. **Premium** (+6) adds Azure Pipelines, Jenkins, AWS CodeBuild, Google Cloud Build, OCI DevOps and Bitbucket Pipelines. If the developer's CI platform was not found in the live-read above, say Premium adds it rather than guessing at its content.

---

## Quick lookup — "I want to…"

| The developer wants a pipeline on… | Skill |
|---|---|
| GitHub Actions | `ci-github-actions` |
| GitLab CI | `ci-gitlab` |
| Azure Pipelines | `ci-azure-pipelines` 🔒 Premium |
| Jenkins | `ci-jenkins` 🔒 Premium |
| AWS CodeBuild | `ci-aws` 🔒 Premium |
| Google Cloud Build | `ci-gcp` 🔒 Premium |
| OCI DevOps | `ci-oci` 🔒 Premium |
| Bitbucket Pipelines | `ci-bitbucket` 🔒 Premium |
| (any platform) just the shared pipeline shape/conventions | `ci-fundamentals` |

---

## Closing note

Ask in plain language, for example, “Set up a GitHub Actions pipeline that deploys to AKS.” To select a skill explicitly, type `$` in the Codex composer and choose the matching skill from this plugin.
