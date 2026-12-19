---
name: visual-identity
description: Use this skill when the user wants to apply a real visual identity/branding to a Next.js project already created by the `scaffold` or `scaffold-advanced` skill (or an equivalent project following the same feature-folder architecture with a neutral placeholder design system) — replacing the neutral tokens, icons, and layout shell with a real brand look. Works two ways depending on what the user has: (1) porting an existing prototype (an HTML/CSS export, a Figma export, images of a purchased theme, screenshots) when one exists, extracting its real tokens/assets/components; or (2) generating a polished generic open-source look (Lucide icons, a palette computed from the primary/secondary brand colors, a free Google Font) when no prototype exists yet. Always asks whether a prototype exists (and where), and always asks for the primary and secondary brand colors, before writing anything. Triggers on requests like "apply this identity/branding to the project", "give this project its real look", "port this template/design into the app", "the project still has the placeholder design, brand it now", "I don't have a design yet, just use something clean with these colors". NOT for creating the project architecture from scratch (that's `scaffold`/`scaffold-advanced`) and NOT for re-auditing an identity already applied with no new input — that becomes the target project's own generated guardrail skill (see the last step).
---

# Visual Identity — brand a scaffolded frontend project

This skill takes a project already created by `scaffold` or `scaffold-advanced` — architecture in place, design system neutral and unbranded, tokens filled with placeholder values — and gives it a **real visual identity**: real colors, real typography, real icons, a real layout shell, and, when a prototype exists, the actual screens it describes. It never creates the project architecture itself — read whichever of `scaffold`/`scaffold-advanced` produced the target project first, so you know exactly what's already there (folder shape, existing atoms/molecules, existing stores) before changing any of it.

Two modes, chosen by what the user has:

- **Port mode** — a real prototype exists (HTML/CSS export, Figma export, a purchased theme, even just screenshots) → extract its real tokens/assets/components and port them in, screen by screen.
- **Generic mode** — no prototype exists yet → generate a clean, modern, professional look from just the two brand colors the user gives you, using free/open-source building blocks (Lucide icons, a computed color ramp, a free Google Font) instead of leaving the project on its neutral placeholder indefinitely.

Both modes end at the same place: the project's existing generated code (components, tokens, layout) gets **restyled and completed** — not rebuilt from scratch — following the exact folder shape `scaffold`/`scaffold-advanced` already established.

---

## When to use / when not to use

- **Use** once a project already exists with the `scaffold`/`scaffold-advanced` architecture (neutral design system, `styles/tokens/*.css`, `components/ui/{atoms,molecules}`) and the user wants it to look real — with or without a concrete prototype.
- **Don't use** to create the project from scratch — that's `scaffold`/`scaffold-advanced`.
- **Don't use** to re-audit a brand already applied, with nothing new to apply — once this skill has run once on a project, prefer using (or generating, see the last step) that project's own guardrail skill for later audits instead of re-running this one from zero.
- If the target project doesn't follow the expected architecture (no `components/ui/{atoms,molecules}`, no `styles/tokens/`, no `components/feature/*`) — stop and confirm with the user how to adapt before proceeding; don't force this shape onto a project with different conventions.

## Required inputs (ask if missing — never assume)

Confirm these inputs with the user before writing anything. Ask for any missing inputs in your final response and end the turn. Wait for the user to reply explicitly before continuing.

1. **Target project path** — confirm it matches the architecture below (see "Architecture prerequisites"); if it doesn't, ask how to adapt before writing anything.
2. **Does a real prototype/template exist** (HTML/CSS files, a Figma export, a purchased theme, even just reference screenshots)? If yes, **where** — path to the files, or the images to look at. This decides Port mode vs. Generic mode below.
3. **Primary and secondary brand colors** — ask for these always, even in Port mode. A template's CSS often has several similar-looking blues/greens; the developer's explicit hex values (or names — "the blue from our logo") resolve which one is *the* brand color instead of you guessing from the file. In Generic mode these two colors are the only visual input you get — don't proceed without them.
4. **Scope** — the whole project at once, or one screen/section first? Large targets (many existing feature folders, or a prototype with many pages) are worth splitting into rounds (see "Scale" below).
5. **Generate the project's own visual-identity guardrail skill at the end?** (Recommended — see the last step.) If yes, what name/scope.
6. *(Port mode only)* **Is there JS behavior in the prototype** (carousel, modals, filters, mocked data) that should become real React interactivity, or is the request purely visual? This changes the effort significantly — confirm before estimating/starting.
7. *(Port mode only)* **Does the prototype use non-English internal names** (CSS classes, ids, JS variables)? If so, those are never copied verbatim into the code — see "Naming convention" below. Only the literal displayed text (labels, buttons, messages) is preserved in the prototype's original language.

## Architecture prerequisites in the target project

This skill assumes (and depends on) the structure `scaffold`/`scaffold-advanced` deliver:
```
app/
  (dashboard)/<route>/page.tsx
  core/{api,models}/
  store/modules/<scope>/
  layout.tsx, providers.tsx, page.tsx, globals.css
components/
  ui/{atoms,molecules}/        — existing neutral design system: check what's actually there before assuming a component exists
  feature/<Name>/
hooks/
  use<Thing>/use<Thing>.ts
styles/
  _reset.css, tokens/*.css      — neutral placeholder values; this skill replaces the VALUES, never restructures the files
public/assets/
```
Only restyle/complete what's actually generated in *this* project — a basic-tier (`scaffold`) project won't have `Toast`/`Pagination`/`DataTable`/a sidebar store; don't invent them here just because an advanced-tier project would have them. If a shell (header/sidebar) doesn't exist yet, this skill creates one (see "Layout shell" below) — that part *is* new, since neither scaffold tier ships one by default.

---

## Port mode — a real prototype exists

### Step 1 — Inventory the prototype completely

Before writing any code, read:
- Every `.html` (full pages, not samples).
- Every `.css` — look first for a dedicated variables/tokens file; if one exists, it's the source of truth for values. If not, tokens must be **inferred** by grouping repeated color/spacing/typography values across the whole stylesheet.
- Every behavior `.js` — reveals runtime-generated elements (toasts, modal content, custom dropdowns) invisible in the static HTML, and interaction logic (filters, sorting, opening/closing a modal) to reproduce in React if input 6 confirmed it's in scope.
- The assets folder (images, icons, fonts) — list everything; nothing gets recreated/redesigned, only copied.

### Step 2 — Extract design tokens

Build (or confirm, if the prototype already has a variables file) the token list by category — colors (background/surface/interactive/text/outline, or whatever grouping fits the prototype), typography (family, weights, size scale, line height), spacing (scale), radius, shadow. Write them into `styles/tokens/*.css` in the target project, replacing the neutral placeholder values file by file (same files `scaffold` already created — don't restructure). **Name tokens generically/reusably** (e.g. `--surface-primary`, not a brand-specific color name), unless the prototype's own naming convention is worth preserving.

### Step 3 — Copy assets literally

Copy (never recreate) logo/icons/images from the prototype into `public/assets/` of the target project, preserving relative folder structure if ported components reference specific paths (e.g. a logo built from multiple SVG fragments positioned by CSS must be copied exactly as-is — fragments + positioning rules — never "flattened" into one file).

### Step 4 — Build/complete the design system (`components/ui/atoms`, `components/ui/molecules`)

For each reusable component the prototype has (button, input, select, tag/badge, table, pagination, modal, toast, accordion, tabs, toggle, checkbox/radio, inline alert, icon button, etc.): if the target project already has that component (from `scaffold`/`scaffold-advanced`), **restyle it in place** — same file, same props contract, only the CSS Module/tokens change. If it doesn't exist yet, create it following the target project's existing pattern (`Name.tsx` + `Name.module.css` + `index.ts`), with props for per-instance variation (never hardcode, never duplicate — same principle `scaffold` already establishes for e.g. `Modal`'s `maxWidth`).

**Apply the fidelity checklist below as you build — don't leave it for an audit afterward:**

1. **Every icon wrapper needs its companion rule**: if a fixed-size `<span>`/container holds a raw `<svg viewBox="...">` with no `width`/`height` of its own, the CSS **must** include `svg { display: block; width: 100%; height: 100%; }` inside that wrapper — otherwise the browser renders the SVG at its intrinsic (much larger) size and it blows out the layout. If the svg is a direct child (no wrapper `<span>`), size it directly on the svg selector instead.
2. **Don't assume every icon follows the same markup pattern** — check the real HTML per component, whether the svg is wrapped or a direct child. Prototypes often mix both for the same kind of element (e.g. text buttons vs. icon-only buttons).
3. **Trace the full CSS cascade before trusting a value** — an ID or specific-class selector can look like "the answer" but be a no-op because a more specific rule further down targets the element actually rendered (the `svg`, not just the `span` wrapping it). Don't stop at the first `grep` that seems to answer the question.
4. **Check the prototype's `.js`, not just its `.html`**, for whole elements generated at runtime (e.g. a toast with a status icon that only exists as a template string inside a JS function).
5. **Don't duplicate spacing already coming from the parent container's `gap`** — if the layout uses flexbox/grid with `gap`, an extra `margin` on a child can double the intended visual spacing.
6. State tones (error, warning, success, progress, neutral, etc.) always use the same trio (container background + border + text) for that tone — never mix a background from one tone with text from another.

### Naming convention (Port mode): translate identifiers, preserve content

If the prototype uses a non-English language in its internal names (a CSS class like `.nomeDoCampo`, an input `id`/`name`, a JS variable, a tab's `value`), **don't copy those names into the React code** — translate to English, keeping only the **literal displayed text** (labels, headers, buttons, placeholders, messages) in the prototype's original language:

- Component, file, folder, prop, function, variable, `interface`/mock field, CSS Module class name → always English.
- A string literal used as an internal identifier, even when never shown on screen — a `Tabs.Trigger`/`Tabs.Content` `value`, a sort/column `key`, an input's `id`/`name`/`htmlFor` → also English. A common mistake is translating only part of a compound name (keeping a template-language prefix while the rest becomes English) — the whole identifier is one thing, never a language mix.
- If the ported page's **URL** needs to stay in the original language (to match a legacy system or business vocabulary) even though the code is in English: in the App Router, the URL comes from the **route folder name**, not the component — name the route folder in the target language and keep `page.tsx` a thin wrapper importing the feature (in English) from `components/feature/<Name>` (same technique `scaffold`'s own "Naming convention" section documents).

### Step 5 — Port the global layout shell

If the prototype has a header/sidebar/nav common to every screen, port it once into `components/feature/Sidebar` (or an equivalent name) + `app/(dashboard)/layout.tsx` — every page/feature reuses this shell, nobody recreates it per screen. If the prototype's JS shows collapse/expand behavior and input 6 confirmed interactivity is in scope, back it with a Zustand store under `app/store/modules/global/` plus a thin hook facade — same pattern `scaffold-advanced` already uses for its toast store, not a new one-off pattern.

### Step 6 — Port each screen as a feature

For each prototype page: `components/feature/<Name>/<Name>.tsx` + `.module.css` + `index.ts` + `<Name>.mocks.ts` (if input 6 confirmed the JS interactivity/mocked data is in scope) + subcomponents in their own folders, and a thin `page.tsx` in `app/(dashboard)/<route>/page.tsx` that only imports and renders the feature — `<Name>` always in English (see "Naming convention" above), `<route>` (the folder name) in whatever language input 7's answer requires for the URL, even if different from the component's language.

---

## Generic mode — no prototype exists yet

No prototype means there is nothing to extract from — the only real input is the two brand colors (input 3). Everything below is a deliberate, opinionated default meant to look clean and professional out of the box, not a guess at what a specific brand "should" look like. Don't invent anything beyond what's specified here without asking.

### Icons — Lucide

Use **`lucide-react`** (MIT-licensed, tree-shakeable, actively maintained, huge coverage) for every icon the project needs. It sidesteps the entire "icon wrapper sizing" bug class from the Port-mode checklist above by design — a Lucide icon is a React component that takes a numeric `size` prop and renders an already-correctly-sized `<svg>`, so there's no separate wrapper `<span>` to keep in sync with the svg's own dimensions:
```tsx
import { Search, Bell, ChevronDown } from 'lucide-react';

<Search size={18} />
<Bell size={20} strokeWidth={1.75} />
```
Standardize on 2-3 fixed sizes across the project (e.g. `16` inline-with-text, `20` standalone/buttons, `24` nav/header) instead of picking an arbitrary size per instance.

### Typography — a free Google Font

Default to **Inter** via `next/font/google` (free, open-source, self-hosted by Next.js at build time — no external request at runtime, no attribution required) unless the user names a different preference:
```tsx
// app/layout.tsx
import { Inter } from 'next/font/google';
const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
```
Fill in `styles/tokens/_typography.css` with a standard scale (e.g. `--text-xs: 12px` through `--text-3xl: 30px`) and a couple of weights (`--font-regular: 400`, `--font-medium: 500`, `--font-semibold: 600`).

### Color ramp — computed from the two brand colors

Set the two given colors directly as the anchor tokens, then derive the rest with native CSS `color-mix()` — no color library dependency needed:
```css
/* styles/tokens/_colors.css */
:root {
  --brand-primary: #<primary-hex>;
  --brand-primary-hover:  color-mix(in srgb, var(--brand-primary) 85%, black);
  --brand-primary-active: color-mix(in srgb, var(--brand-primary) 70%, black);
  --brand-primary-subtle: color-mix(in srgb, var(--brand-primary) 12%, white);
  --on-primary: #ffffff; /* flip to a dark color instead if --brand-primary is light — check contrast */

  --brand-secondary: #<secondary-hex>;
  --brand-secondary-hover: color-mix(in srgb, var(--brand-secondary) 85%, black);

  /* Structural neutrals — keep close to scaffold's own placeholder values,
     these rarely need to be brand-derived */
  --background: #ffffff;
  --surface: #f8f9fa;
  --text-onsurface: #111827;
  --text-oninactive: #6b7280;
  --outline: #e2e8f0;

  /* Semantic state colors — deliberately NOT derived from the brand hue;
     a brand's primary color should never accidentally become "the error color" */
  --error: #dc2626;
  --success: #16a34a;
  --alert: #d97706;
  --info: #2563eb;
}
```
Check contrast on `--on-primary` against `--brand-primary` (aim for WCAG AA, ≥4.5:1 for text) — if the given primary color is light, flip `--on-primary` to a dark neutral instead of white.

### Layout shell — a generic modern dashboard shell

Build (if the target project doesn't have one yet) a standard shell: a collapsible `Sidebar` (nav items with Lucide icons, active-route highlight using `--brand-primary-subtle`) + a `Topbar` (page title, optional search `Input`, a user-avatar placeholder) wrapping `app/(dashboard)/layout.tsx` — using the design system atoms/molecules already generated by `scaffold`/`scaffold-advanced`, not new one-off markup. Back the collapse/expand state with a Zustand store under `app/store/modules/global/` + a hook facade, same pattern as `scaffold-advanced`'s toast store. Corners: `--radius-md: 10px` on cards/inputs/buttons, `--radius-lg: 16px` on modals/panels. Shadows: one subtle elevation level for cards (`0 1px 3px rgba(0,0,0,.08)`), a slightly stronger one for modals/popovers.

### Logo

Never invent a graphic logo. If the user has a real logo file, ask for it and drop it into `public/assets/` as-is. If they don't, use a simple **wordmark** — the project name set in the chosen font at a fixed weight/size — rather than fabricating an icon/mark that has no basis to be "the" brand mark.

### What Generic mode does NOT do

It does not invent screens, copy, or business-specific layout beyond what `scaffold`/`scaffold-advanced` already generated (the example feature, the shell) — it only **retheme**s what exists: swap tokens, swap icons, swap font, add the shell if missing. Porting real target screens still requires either a prototype (→ Port mode) or normal feature-by-feature implementation work, which is out of this skill's scope.

---

## Step 7 (both modes) — Validate

`npx tsc --noEmit`, `npm run lint`, build (in every mode the project supports — server and static export, if dual build mode was set up by `scaffold-advanced`), `npx vitest run`, and start the dev server to confirm every touched route renders without error. A `curl` for HTTP status isn't enough to catch a visual bug — open it in a browser and, in Port mode, compare side by side with the prototype.

## Step 8 — Generate/update the project's visual-identity guardrail skill (recommended)

If input 5 confirmed it, create `.agents/skills/<skill-name>/SKILL.md` in the target project. Use the confirmed name or `<project-name>-visual-identity`, normalized to lowercase kebab-case. Add YAML frontmatter with `name` and `description`, then write the guide in two parts:

- **Part A — Guide**: the token table (name → value → usage, from the palette above or Step 2's extraction), logo handling notes, icon convention (Lucide, standardized sizes), component inventory (component → visual contract: dimensions, colors, states), page layout patterns (shell, section header, toolbar, modal form).
- **Part B — Guardrail**: a conformance checklist to run before calling a screen done (colors only from tokens, typography only from the defined scale, icons following the sizing convention, components reused rather than recreated, code identifiers in English with content preserved in the target language — see "Naming convention" above, including the internal-identifier-as-string case), what to do when a case isn't covered (never invent, compose from what exists, flag and ask if that's not possible), and — Port mode only — the fidelity audit process (reread the full prototype, check every literal value against it, trace the CSS cascade before accepting a value that "looks right", check JS-generated elements).

Use the real values extracted/computed this time — this skill becomes the project's permanent source of truth, the same way the shared component base gets a dedicated fidelity audit after the first implementation pass (see "Scale" below).

---

## Scale — many existing screens or a large prototype

1. **Build the shared base first** (tokens, assets, design system, shell) — always sequential/solo, never parallel, since multiple agents touching `components/ui/*` at once collide.
2. **Validate the base** (`tsc`/lint/build) before moving on.
3. **Retheme/port screens in parallel** — one agent per screen/feature, each with a self-contained prompt explaining: the project's architecture, the inventory of already-available UI components (with their prop signatures), and the rule **"never edit `components/ui/*` — if something's missing there, solve it locally in your feature and report the gap in your final report."**
4. **Consolidate reported gaps** (shared-component extensions more than one screen needed) in a single pass, once every agent from step 3 is done.
5. **Run a second parallel wave — fidelity audit** — one agent per screen, comparing what was implemented against the prototype (Port mode) or against this skill's own default spec (Generic mode) line by line, same checklist as Step 4/the Generic-mode spec, same no-solo-edits-to-shared-components rule. Passing `tsc`/lint/build never means faithful to the source — real fidelity gaps (wrong icon size, doubled spacing, a missing element) only surface in a dedicated visual audit done afterward.
6. Consolidate again, validate end-to-end, and only then generate/update the guardrail skill (Step 8).

---

## Inviolable rules

1. **Never invent a design value** not sourced from the prototype (Port mode) or from this skill's own computed palette/spec (Generic mode) — if a case isn't covered, compose from what already exists; if that's not possible, stop and ask instead of deciding alone.
2. **Never recreate/redesign an asset** — always copy the original file (Port mode), or use a plain wordmark instead of a fabricated logo (Generic mode).
3. **Never edit a shared component (`components/ui/*`) from two parallel workstreams without coordinating** — see "Scale" above.
4. **Always validate both technically** (`tsc`, lint, build) **and visually** (dev server, side-by-side with the prototype in Port mode) before reporting done — neither check substitutes for the other.
5. **Prefer restyling the code `scaffold`/`scaffold-advanced` already generated over rewriting it** — same component files, same props contracts; only tokens/CSS/icons/assets change, unless a genuinely new component is required and doesn't exist yet.
6. If the prototype includes behavior JS and input 6 confirmed it's in scope, the ported interactivity must be **functionally real in React** (local state, handlers) — not a static clone that only looks the same.
7. **Never copy a non-English code identifier straight from the prototype into React** — translate the identifier, keep only the literal displayed text (see "Naming convention" above). This includes mock fields that "look like" business data — they're code until real integration defines the contract.
8. **In Generic mode, never derive a semantic state color (error/success/warning/info) from the brand hue** — keep them independent, fixed, accessible defaults.

## References

- `scaffold` / `scaffold-advanced` — define the architecture this skill assumes in the target project (see "Architecture prerequisites" above). Read whichever one produced the target project before changing anything.
- The target project's own visual-identity guardrail skill, if one already exists (see Step 8) — the permanent guide+guardrail to keep updated every time a new prototype/palette is applied.
