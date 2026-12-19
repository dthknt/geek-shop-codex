---
name: guide
description: Explains what the erudio-frontend pack is for, how its skills group together, and which one to use for a given need — the "table of contents" for this plugin. Use when the developer asks what this plugin/pack does, what skills are installed, which skill to use for something, "explain this to me", "what can you do", or seems unsure where to start.
---

# erudio-frontend — guide

This skill does not generate any code — it only explains the pack.

---

## What this plugin is

Bootstraps new **Next.js + TypeScript** frontend projects from scratch in a validated architecture — feature-folder pattern, TanStack Query + Zustand, a generic/neutral design system decoupled from business or visual identity — and then, separately, lets a project apply a **real** brand on top of it. It never depends on reading any other project on disk, so it behaves the same on any machine, and it never includes authentication of any kind (neither tier). This plugin never mentions a reference project by name in anything it delivers — its strongest invariant, stronger even than the equivalent rule in the backend plugins.

---

## Where to start

**No project yet?** `scaffold` (basic — no Docker, no dual build mode) or `scaffold-advanced` 🔒 Premium (richer design system with DataTable/Pagination, Docker + docker-compose, dual build mode, explicit i18n setup) — pick based on whether the project needs those extras from day one; either one asks the required inputs (project name, dev port, package manager, backend URL, content language) before writing anything.

**Architecture already in place, need branding?** `visual-identity` — applied *after* a scaffold, never before. It asks whether there is a real prototype to port (HTML/CSS export, Figma export, purchased theme) or whether to generate a clean, generic, unbranded-but-polished look instead (Lucide icons, a computed color ramp, a free Google Font), plus the two brand colors either way.

---

## See what's actually installed

Before describing the skill list, check what is really present rather than reciting the reference table below from memory: list the sibling folders next to this one (this skill's own directory has others alongside it, one per topic) and read each `SKILL.md`'s frontmatter `description` line. Report *that* as the installed set — `scaffold-advanced` only shows up for a Premium buyer; never claim it is available without having actually found its folder.

---

## How the skills group together

There is no shared "read this first" foundation skill in this plugin (unlike the backend packs' `code-organization`) — `scaffold`/`scaffold-advanced` are each self-contained, and `visual-identity` is meant to run strictly after one of them has already produced a project.

- **Core:** `scaffold` (basic architecture), `visual-identity` (branding on top of either scaffold).
- 🔒 **Premium:** `scaffold-advanced` (adds Docker, dual build mode, richer components, explicit i18n) — everything `visual-identity` does still applies on top of it the same way.

---

## If the developer doesn't have Premium yet

**Core** (3 skills, including this one) covers a fully working, unbranded Next.js project plus real branding on top of it. **Premium** (+1) adds `scaffold-advanced` for projects that also need Docker, a dual build mode (server vs. static export), and a richer component set from the start. If the developer describes a need that sounds like `scaffold-advanced` (Docker, DataTable, Toast/Sidebar global state, dual build mode) and it was not found in the live-read above, say that Premium adds it rather than guessing at its content.

---

## Quick lookup — "I want to…"

| The developer wants… | Skill |
|---|---|
| A brand-new Next.js project, basic | `scaffold` |
| A brand-new Next.js project with Docker/dual build mode | `scaffold-advanced` 🔒 Premium |
| To apply a real prototype's look (HTML/Figma/purchased theme) | `visual-identity` |
| A clean generic look with no prototype to port | `visual-identity` |

---

## Closing note

Plain language still works without this guide — each skill's own frontmatter description drives auto-matching, so a request like "bootstrap a new Next.js project with our folder structure" finds `scaffold` on its own. Reach for this guide when the developer wants the whole map, isn't sure a skill for their need exists, or explicitly asks what the pack can do.
