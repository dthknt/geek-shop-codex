---
name: scaffold
description: Use this skill when the user asks to create/generate/bootstrap a NEW frontend project from scratch using a specific validated architecture (Next.js App Router + TypeScript + TanStack Query + Zustand + Axios + feature-folder pattern, with a generic design system decoupled from screen code) — NOT for visual identity/branding (that is the scope of a project's own branding skill, if one exists). Triggers on requests like "create a new frontend project", "bootstrap a Next.js project with our folder/state structure", or any new-project request that mentions reusing a validated architecture/stack without copying visual identity or business domain from another specific project.
---

# Frontend Architecture Scaffold (Next.js) — basic

This skill is **self-contained**: all the architecture knowledge needed (config, folder structure, component/state/data patterns, code examples) is described here. It does **not depend on re-reading any other project on disk** — it works the same way on any machine, even with no reference project installed locally.

This skill generates the **architecture** of a new frontend project — stack, folder structure, code conventions, component/state/data patterns, how to bootstrap it. It **never** decides visual identity (colors, typography, logo, icons) or business domain — that is always the scope of a separate, project-specific step/skill, applied **after** the architecture below is already in place.

> If the user's request is about **colors, logo, tokens, icons, or anything visual**, that is not this skill's scope. This skill delivers a running project with a generic/neutral (unbranded) design system, ready to receive visual identity later.

This is the **basic** variant: no Docker, no dual build mode, no corporate SSO/authentication. It covers the core architecture every project needs; those concerns are left for a dedicated advanced skill.

---

## When to use / when not to use

- **Use** when the request is clearly "I want a new project with this architecture" — any business domain, any branding, possibly a different backend, but the same way of organizing Next.js/React/TypeScript.
- **Don't use** to add a feature to a project that already exists (that's normal implementation work, not scaffolding).
- **Don't use** to apply/port a specific visual layout (HTML template, Figma, prototype) — that is a separate step, done after the scaffold below is ready.

## Required inputs (ask if missing — never assume)

Confirm these inputs with the user before writing any file:

1. **New project name/directory**, and, if known, a one-line description of the business domain (only to name the example feature — not to design real business UI).
2. **Dev port** — always ask, never assume 3000: it's common to already have other projects running on default ports.
3. **Package manager** — ask; recommended default is **npm** if the user has no preference (most universal, no extra tooling).
4. **Backend**: does it already exist? What URL/port in dev, and what path convention (`/api/v1`, etc.)? If it doesn't exist yet, leave the envs blank with a comment explaining each one's purpose.
5. **Language of content shown to the user** (labels, text, toast/validation messages) — if not English, apply the naming convention below ("Code in English, content in the user's language") from the first line written, not as a retrofit later.

Ask for any missing inputs in your final response and end the turn. Wait for the user to reply explicitly before continuing.

---

## Stack

- **Next.js (App Router)** + **React** + strict **TypeScript**.
- **Tailwind CSS v4** + per-component **CSS Modules** (hybrid — Tailwind for utility classes, a CSS Module so each component has its own namespaced stylesheet).
- **TanStack Query** (server state) + **Zustand** (UI/client state), organized by module/feature.
- **Axios** with a central instance + interceptors (`app/core/api/httpClient.ts`), one file per REST resource.
- **Vitest** + **Testing Library** (`jsdom`, v8 coverage), tests colocated in `__test__/` folders next to the code.
- **ESLint 9** (flat config, `eslint-config-next`) + **Prettier**.
- Package manager per input 3.

## Folder structure

```
app/
  (dashboard)/<route>/page.tsx      — screens; keep page.tsx thin (see below)
  core/
    api/                           — axios (httpClient) + 1 file per REST resource
    models/                        — TS types per domain
  store/modules/<scope>/           — Zustand, one file per store, grouped by feature/scope
  layout.tsx, providers.tsx, page.tsx, globals.css
components/
  ui/atoms/, ui/molecules/         — generic and REUSABLE design system — but NEUTRAL (no brand color/token; see "Neutral design system")
  feature/<Name>/                  — components specific to one screen
hooks/
  use<Thing>/use<Thing>.ts         — one hook per folder (TanStack Query, or a store facade)
styles/
  _reset.css, tokens/*.css         — only the token STRUCTURE (one file per category); actual VALUES come from a separate visual-identity step
public/assets/                     — folder ready to receive real assets later
```

---

## Root config examples

### `package.json`

```json
{
  "name": "<project-name>",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev -p <PORT>",
    "build": "next build",
    "start": "next start -p <PORT>",
    "lint": "eslint",
    "lint:fix": "eslint --fix",
    "format": "prettier --write .",
    "test": "vitest",
    "test:coverage": "vitest run --coverage"
  },
  "dependencies": {
    "next": "^16",
    "react": "^19",
    "react-dom": "^19",
    "@tanstack/react-query": "^5",
    "zustand": "^5",
    "axios": "^1"
  },
  "devDependencies": {
    "typescript": "^5",
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "eslint": "^9",
    "eslint-config-next": "^16",
    "eslint-config-prettier": "^10",
    "prettier": "^3",
    "tailwindcss": "^4",
    "@tailwindcss/postcss": "^4",
    "vitest": "^4",
    "@vitejs/plugin-react": "^4",
    "vite-tsconfig-paths": "^6",
    "@testing-library/react": "^16",
    "@testing-library/jest-dom": "^6",
    "@testing-library/dom": "^10",
    "@vitest/coverage-v8": "^4",
    "jsdom": "^27"
  }
}
```
**After installing, always run `npm audit`** — if a version with a known CVE shows up (e.g. `next` has a history of this), bump to a newer patch version of the same major before continuing. Never deliver a new project that already starts out with a known vulnerability.

### `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] },
    "types": ["node", "vitest/globals", "@testing-library/jest-dom", "next"]
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts", ".next/dev/types/**/*.ts", "**/*.mts"],
  "exclude": ["node_modules"]
}
```

### `next.config.ts`

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },

  // Covers direct browser navigation (file download, <a href="/api/...">);
  // axios calls use NEXT_PUBLIC_API_URL directly (see httpClient.ts).
  async rewrites() {
    if (!process.env.NEXT_PUBLIC_API_URL) return [];
    return [
      {
        source: '/api/v1/:path*',
        destination: `${process.env.NEXT_PUBLIC_API_URL}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
```

### `eslint.config.mjs`

```js
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import eslintConfigPrettier from 'eslint-config-prettier';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  eslintConfigPrettier,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'coverage/**', 'dist/**', 'tmp/**']),
]);
```

### `.prettierrc.json`

```json
{
  "printWidth": 120,
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "tabWidth": 2
}
```

### `vitest.config.ts` + `vitest.setup.ts`

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['**/*.test.{ts,tsx}'],
    css: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['**/*.{test,spec}.{ts,tsx}', '**/*.d.ts', '**/*.module.css', '**/node_modules/**', '**/app/core/api/**', '**/app/store/**', '**/index.ts', '**/*.config.{js,ts,mjs}', '**/public/**'],
    },
  },
});
```
```ts
// vitest.setup.ts
import '@testing-library/jest-dom';
import { vi } from 'vitest';

// jsdom doesn't implement matchMedia; mock required for responsive components.
if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false, media: query, onchange: null,
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
      addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
    }),
  });
}
```

### `.env.example`

```bash
# Backend base URL. Used by axios (app/core/api/httpClient.ts) and by the
# proxy rewrite in next.config.ts.
NEXT_PUBLIC_API_URL=http://localhost:8080

PORT=<PORT>
```

---

## Component pattern

- **Generic design system first (`ui/atoms`, `ui/molecules`), specific components after.** Build/reuse documented primitives with a clear API (Button, Input, Select, Modal, DataTable, Toast, Pagination, Panel, etc.) — never inline styling scattered across features.
- **Shared components must expose props for per-instance variation**, not hardcoded values or duplication. Concrete example — a `Modal` that needs different widths per use case:

```tsx
// components/ui/molecules/Modal/Modal.tsx
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Each instance can have its own width; defaults to 600px. */
  maxWidth?: number;
}

export default function Modal({ isOpen, onClose, title, children, footer, maxWidth = 600 }: ModalProps) {
  return (
    <div className={`${styles.overlay} ${isOpen ? styles.isOpen : ''}`}>
      <div className={styles.modal} style={{ maxWidth }} role="dialog" aria-modal="true" aria-label={title}>
        {/* header/body/footer */}
      </div>
    </div>
  );
}
```
```tsx
// usage: <Modal title="Details" maxWidth={720} isOpen={...} onClose={...}>...</Modal>
```
Wrong would be: (a) hardcoding `max-width: 600px` in CSS with no prop at all, leaving every screen that needs a different size "a bit off", or (b) copying the entire `Modal` in one feature just to change that number. The same principle (an optional prop with a sensible default, instead of hardcoding/duplication) applies to any shared component a screen needs to vary.

- **Feature folder pattern**: each screen becomes `components/feature/<Name>/<Name>.tsx` + `.module.css` + `index.ts` (barrel) + `<Name>.mocks.ts` (if there's no backend yet) + subcomponents in their own folders. `page.tsx` stays thin:

```tsx
// app/(dashboard)/books/page.tsx
import Books from '@/components/feature/Books';

export default function BooksPage() {
  return <Books />;
}
```
```ts
// components/feature/Books/index.ts
export { default } from './Books';
```

- **Mocked data** (before the backend exists): a typed TypeScript array in a `<Feature>.mocks.ts` file, local state via `useState`/`useReducer` in the feature's root component:

```ts
// components/feature/Books/Books.mocks.ts
// Interface/type fields are always in English (see "Naming convention"
// below) — only the example VALUES follow the user's language, if not English.
export interface Book {
  id: string;
  title: string;
  status: 'available' | 'loaned';
}

export const MOCK_BOOKS: Book[] = [
  { id: '1', title: 'Sample Book A', status: 'available' },
  { id: '2', title: 'Sample Book B', status: 'loaned' },
];
```
No need for Zustand/TanStack Query for a pure mock with no backend — those layers come in once the real integration happens (see "Data/state pattern").

- **Parallel coordination**: if several features are being built/audited in parallel (by multiple agents/devs), each one only edits its own feature folder; nobody edits `components/ui/*` alone without coordinating — real conflict risk otherwise.

## Naming convention: code in English, content in the user's language

Fixed rule, independent of the final product's language: **every code identifier is in English** — file name, folder, component, function, variable, type/interface, `interface`/object field (including in mocks), CSS Module class, and code comment. **Only what is literally shown/sent to the user** follows the target product language (input 5): visible labels, screen text, toast/validation messages, user-facing log messages, and mocked example data (names, statuses, free text).

This applies even when it looks like "just a mock value" — don't assume an `interface`/mock field will inherit the language of a future API contract just because it looks like a business name; it's code until the real integration defines the contract.

**Watch out for a string literal used as an internal identifier** (it's not content, even though it's a string): a tab's `value` (e.g. Radix `Tabs.Trigger`/`Tabs.Content`), a column/sort comparator `key`, HTML `id`/`name`/`htmlFor` attributes. These stay in English even when the label displayed next to them (the tab's label, the column header) is in the user's language. A common mistake is translating only part of a composite identifier (e.g. keeping a prefix/suffix in the user's language while the rest becomes English) — the whole identifier name must be one single thing, never a mix.

**If the product needs URLs in the user's language** (e.g. to match a legacy system or business vocabulary) while keeping the code 100% in English: in the Next.js App Router, the URL segment comes from the **route folder name** (`app/(dashboard)/<folder>/page.tsx` → `/<folder>`), not from the file's content. Name the route folder in the target language and keep `page.tsx` as a thin wrapper importing the component (itself in English) from `components/feature/<Name>`.

## Neutral design system

The new project receives the token **structure** (`styles/tokens/*.css`, one file per category) filled with a **minimal, neutral** set, just enough to prove the mechanism works, without defining a brand:

```css
/* styles/tokens/_colors.css — neutral placeholder, replace with real values later */
:root {
  --background: #ffffff;
  --surface: #f2f2f2;
  --surface-primary: #1f2937;
  --text-onsurface: #111827;
  --text-oninactive: #6b7280;
  --outline: #d1d5db;
  --error: #dc2626;
  --success: #16a34a;
  --alert: #d97706;
}
```
```css
/* styles/tokens/_spacing.css */
:root {
  --spacing-4: 4px; --spacing-8: 8px; --spacing-12: 12px; --spacing-16: 16px;
  --spacing-24: 24px; --spacing-32: 32px; --spacing-40: 40px;
}
```
```css
/* styles/tokens/index.css */
@import './_colors.css';
@import './_typography.css';
@import './_spacing.css';
@import './_radius.css';
```

Document in the new project's README: "temporary neutral tokens — replace with real values once there's an approved prototype/design, ideally via a dedicated visual-identity step/skill".

## Favicon / app icon

The new project ships with a minimal neutral placeholder icon (e.g. the Next.js default icon, or no icon file at all and let Next serve the default `favicon.ico`) — never an invented one. Document in the README that it's temporary, pending a real visual-identity step.

## Data/state pattern

```ts
// app/core/api/httpClient.ts
import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

export class ApiError extends Error {
  constructor(message: string, public status?: number) { super(message); this.name = 'ApiError'; }
}

async function requestInterceptor(config: InternalAxiosRequestConfig) {
  // Attach any request-level headers here (e.g. an auth token, once the
  // project adds authentication — out of scope for this basic scaffold).
  return config;
}

function errorResponseInterceptor(error: unknown) {
  if (axios.isCancel(error)) return Promise.reject(error);
  const axiosError = error as AxiosError<{ message?: string }>;
  if (!axiosError.response) return Promise.reject(new ApiError('Could not connect to the server.', 0));
  const { status, data } = axiosError.response;
  return Promise.reject(new ApiError((typeof data === 'object' && data?.message) || 'Unexpected server error.', status));
}

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ? `${process.env.NEXT_PUBLIC_API_URL}/api/v1` : '/api/v1',
  headers: { 'Content-Type': 'application/json' },
});
api.interceptors.request.use(requestInterceptor);
api.interceptors.response.use((r) => r, errorResponseInterceptor);
```
```ts
// app/core/api/books.ts — one file per REST resource
import { api } from './httpClient';

export interface Book { id: string; title: string; }

const booksService = {
  async list(): Promise<Book[]> {
    const { data } = await api.get<Book[]>('/books');
    return data;
  },
};
export default booksService;
```
```ts
// hooks/useBooks/useBooks.ts
import { useQuery } from '@tanstack/react-query';
import booksService from '@/app/core/api/books';

export const useBooks = () =>
  useQuery({ queryKey: ['books'], queryFn: () => booksService.list(), retry: 1 });
```
```ts
// app/store/modules/global/useToastStore.ts — Zustand for UI/client state
import { create } from 'zustand';

interface ToastStore {
  toasts: { id: string; message: string }[];
  addToast: (message: string) => void;
}
export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  addToast: (message) => set((s) => ({ toasts: [...s.toasts, { id: Date.now().toString(), message }] })),
}));
```
```tsx
// app/providers.tsx — QueryClient configured to always fetch fresh data
// when switching screens; adjust to the project's real needs.
'use client';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 0, refetchOnWindowFocus: false, refetchOnMount: true, retry: 1 } },
  }));
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
```

## Bootstrap process

- Scripts and configs: see "Root config examples" above.
- The new project's `README.md` must document: how to run it, the stack, folder structure, routing pattern, and a "what's real vs. what's a skeleton" section (what already works for real vs. what's a placeholder/mock waiting for integration). Focus on "how to run", not deep architecture — that's `ARCHITECTURE.md` (see below).

## `ARCHITECTURE.md` — architecture documentation

Besides `README.md` (quickstart), every project generated by this skill gets an `ARCHITECTURE.md` at the root, documenting **how the project works internally** — the reference material for whoever maintains/continues development later. Recommended structure (adapt whatever doesn't apply):

1. **Overview** — what the project is, who consumes it, current status (what's real vs. skeleton).
2. **Tech stack** — a technology → why table (not just a list).
3. **High-level diagram** (Mermaid `graph`) — the external pieces the app talks to (backend, etc.) and the basic flow between them.
4. **Folder structure** — the annotated tree (see "Folder structure" above) + a dependency diagram between layers (`page → feature → ui/hooks → core/store`, always one direction).
5. **Real file tree** — one feature fully detailed as an anatomy example (every one of its files), the rest summarized in one line each.
6. **Routing** — a diagram of the routes; if input 5 resulted in URLs in a language different from the code, document the route-folder-decoupled-from-component technique here (see "Naming convention" above).
7. **State management** — a table/diagram of TanStack Query vs. Zustand, when to use each.
8. **Data/API layer** — a diagram of the `httpClient` interceptor flow.
9. **Design system** — inventory of atoms/molecules + the extensible-API principle (optional prop instead of hardcoding/duplication), with a real example from the project.
10. **Feature folder pattern** — a composition diagram (`page.tsx` → root component → sub-parts → `ui/*`).
11. **Naming convention** — recap of the "code in English, content in the user's language" rule (see above), if the product's language isn't English.
12. **Testing** — commands and coverage approach.
13. **Advantages of this architecture** — a short list of trade-offs it handles well (layer isolation, extensible design system, incremental mock→real-API migration, etc.).
14. **How to add a new feature** — a step-by-step checklist referencing the sections above.
15. **References** — link to `README.md` and any visual-identity skill for the project, if one exists.

Use **Mermaid** diagrams (`graph`, `sequenceDiagram`) in ` ```mermaid ` blocks — they render natively on GitHub/VS Code with no extra tooling. All content must reflect **this specific project** (real feature names, real routes, real flow) — not a generic template left with unfilled placeholders.

---

## Process (always in this order)

1. **Ask what's missing** ("Required inputs" section) — don't write any file before having every answer.
2. **Create the new project's folder structure** (same shape as "Folder structure").
3. **Write the root configs** (package.json, tsconfig, next.config.ts, eslint, prettier, vitest, `.env.example`, `.gitignore`) — using the examples above, adapting project name and port.
4. **Write `app/core/api/httpClient.ts`.**
5. **Write a minimal, neutral design system** in `components/ui/atoms` (at least Button, Input, Select) and `components/ui/molecules` (at least Modal, DataTable) — styled with the neutral tokens above, documenting in the README that they're temporary.
6. **Write `app/layout.tsx`, `providers.tsx`, `page.tsx`, `globals.css`** — same pattern (`QueryClientProvider` wrapping the tree); include the favicon (neutral placeholder — see "Favicon / app icon" above).
7. **Write one simple, neutral example feature** proving the `page → feature → ui/* → hooks/mocks` composition — use the real domain the user mentioned in input 1, or default to a small library example (`Books`, as shown throughout this skill) if they haven't described anything yet.
8. **Write the new project's `README.md`.**
9. **Write the new project's `ARCHITECTURE.md`** (see dedicated section above).
10. **Validate end to end**: install dependencies, `tsc --noEmit`, lint, build, run the tests, and start the dev server on the chosen port to confirm it responds before reporting the task as done.

---

## Inviolable rules

1. **Never copy color, token, logo, icon, or anything visual-identity-related** from another project into the new one on your own initiative — that is the scope of a separate visual-identity step/skill, to be done later once there's a real prototype/design.
2. **Never copy business-domain naming** from another project — use the domain the user described, or default to the small library example (`Books`) if they haven't described anything yet.
3. **Never assume the dev port or package manager** — confirm both before writing files ("Required inputs" section).
4. **Always validate** (typecheck, lint, build, dev server) before reporting the task as done — a project that "looks right" but doesn't compile doesn't count as delivered.
5. If the dependency resolver picks a version with a known CVE (`npm audit` isn't clean), **fix the version before reporting it as ready**.
6. **Code identifiers are always in English**, even when the product's language (input 5) isn't — see "Naming convention" above. This includes string literals used as internal identifiers (a tab's `value`, a column/sort `key`, an input's `id`/`name`), not just variable/file names.
7. **Never mention, in the new project's `README.md`/`ARCHITECTURE.md`, the name of another project used as inspiration/reference** — the documentation describes the architecture as the new project's own, not as derived from a named external source. This holds even if this skill itself (or the user, in conversation) named a reference project along the way — the mention stays in the conversation, never in the delivered files.
