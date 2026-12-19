# erudio Frontend — Skills for Codex

This plugin teaches **Codex** (the AI coding assistant) how to build a new Next.js + TypeScript frontend project from scratch, in the exact "erudio" style taught in the course, and then how to give that project a real visual look (colors, icons, layout) once it's ready. Once installed, you just ask Codex in plain English (or Portuguese, or any language) for what you want, and it follows these rules automatically.

You do not need to read any code inside this plugin. You do not need to open the `skills/` folder. You only need to know how to install it once, and then how to talk to Codex about it. That's the entire learning curve.

---

## Part 1 — What is a "skill", in one paragraph

A **skill** is a written set of instructions that teaches Codex a specific way of doing something — in this case, 4 different topics of frontend development. When you type a request in Codex, it automatically recognizes which skill matches what you're asking for and follows it. You can also call a skill by its exact name if you want to be 100% sure which one is used. Both ways are explained below, with examples.

---

## Part 2 — Installing this plugin

Open a terminal in `Codex/erudio-frontend/codex` with the Codex CLI installed. Register the local marketplace and install the plugin:

```sh
codex plugin marketplace add .
codex plugin add erudio-frontend@erudio-frontend-marketplace
codex plugin list --marketplace erudio-frontend-marketplace
```

You can also install it through the ChatGPT desktop app. After registering the marketplace, restart the app, open the Codex plugin directory, and select **Erudio Frontend Premium** from **Erudio Frontend**. [Local plugin installation](https://developers.openai.com/plugins/build/plugins#install-a-local-plugin-manually)

In a new Codex session, type `$` and select `guide` from Erudio Frontend Premium to confirm the skills are available.

---

## Part 3 — How to actually use it (this is the part you'll use every day)

There are two ways to ask Codex to use one of these skills. Both work equally well — use whichever feels natural.

### Way 1 — Just describe what you want, in plain language

Codex reads your request and figures out, on its own, which skill applies. You don't have to know any skill names for this to work. Example:

> "Create a new frontend project called `catalog-app`, using this course's architecture."

### Way 2 — Call the skill by its exact name

Type `$` in the Codex composer and select the skill from Erudio Frontend Premium. For example, choose `scaffold` to use it for your request.

### The full list of skills in this package

This Premium package includes all four skills.

| Skill name | What it does, in plain words | Example prompt you can copy-paste |
|---|---|---|
| `guide` | Explains what this pack is for, how the skills group together, and which one to use for a given need — the "table of contents" for the whole pack. | "What does this plugin do, and which skill do I need to brand my project?" |
| `scaffold` | Creates a **brand new** Next.js + TypeScript project from scratch, with this course's folder structure, state management, and a plain, unbranded (neutral) design — ready for you to build real screens on top of. It will ask you a few quick questions first (project name, dev port, package manager, backend URL, language) — just answer them. | "Create a new frontend project called `catalog-app`, port 3100, backend at `http://localhost:8080/api/v1`, content in English." |
| `visual-identity` | Takes a project already created by `scaffold` (or `scaffold-advanced`) and gives it a **real look**: real colors, icons, fonts, and layout, instead of the plain placeholder design. Works whether or not you already have a design/prototype ready (see the two examples below). | See the two examples right below this table. |
| `scaffold-advanced` | Everything `scaffold` does, plus a richer set of ready-made components (tables, pagination, pop-up notifications), Docker support, and the ability to build the same project two different ways (as a regular server, or as a static website). Also asks a few quick questions first. | "Create the project with scaffold-advanced — I need Docker and the DataTable/Pagination components from the start." |

### Two examples for `visual-identity`, since it works two different ways

**If you already have a design/prototype** (an HTML/CSS export, a Figma export, a purchased theme):

> "Use the visual-identity skill on this project — the prototype is in `./design/prototype/`, primary color `#0F62FE`, secondary color `#161616`."

**If you don't have a design yet** — just tell it your two brand colors and it builds a clean, professional look on its own (free icons, a computed color palette, a free Google Font):

> "I don't have a design yet — apply a clean visual identity to this project using `#0F62FE` as the primary color and `#161616` as the secondary color."

### A tip for building a whole project from scratch

If you're not sure what order to do things in, just ask Codex exactly that:

> "I'm starting a new frontend project for this course. Walk me through it step by step — scaffold it, then help me apply a visual identity."

You do not need to memorize an order yourself — Codex already knows it.

---

## Part 4 — Premium edition

This package is version `2.0.0` and includes all four skills, including `scaffold-advanced`.

If an earlier Codex marketplace with the same name points to another folder, check its path with `codex plugin marketplace list`. Remove the old source with `codex plugin marketplace remove erudio-frontend-marketplace`, then repeat the installation commands from this package's `codex` folder.

---

## Common problems (read this before asking for help)

**The marketplace or plugin is missing**

Check `codex plugin marketplace list` for the marketplace and its folder, then check `codex plugin list --marketplace erudio-frontend-marketplace` for the installed version.

**Skill suggestions are missing**

Confirm the plugin is enabled and start a new Codex session. Type `$` and select a skill listed under Erudio Frontend Premium.

**I don't know which skill to use for what I'm trying to do**
Don't worry about it — just describe what you want in plain language (see "Way 1" in Part 3) and Codex will pick the right skill for you.
