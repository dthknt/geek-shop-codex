---
name: scaffold-advanced
description: Advanced Next.js scaffold — richer design system (DataTable, Pagination, Toast/Sidebar global state), Docker + docker-compose, dual build mode (server vs. static export), and an i18n-aware setup step covering routes, UI text, logs and alerts. Builds on the basic scaffold skill; still no authentication of any kind (out of scope, not just Azure).
---

# Frontend Architecture Scaffold (Next.js) — advanced

This builds directly on top of the basic `scaffold` skill — same stack (Next.js App Router, TypeScript, TanStack Query, Zustand, Axios, feature-folder pattern, neutral design system), same inviolable rules. Read that skill first; this one only covers what it doesn't: a richer design system inventory, Docker, dual build mode, and a broader, explicit i18n setup question.

**Authentication is still out of scope** — not just Azure-specific login, *any* authentication. If a project needs it, that's a separate concern to integrate independently later, following whatever layered pattern (config → instance → provider → hook) fits the chosen provider. This skill never writes login/session/token code.

**Visual identity is still out of scope.** The design system below is functional and neutral (structure, behavior, accessibility) — colors/typography/branding are always a separate later step, exactly as in the basic skill.

---

## Before writing any code — ask the developer

Confirm these inputs with the developer before writing any file:

1. **Language of routes, UI text, and logs/alerts.** "Should route segment names, user-facing text (labels, screen copy, toast/validation messages), AND developer-facing log/alert messages be in English, Portuguese, or another language you specify?" This skill's own examples below are written in English by default, including route names — but the actual project you generate follows the developer's answer here, not the examples' language. See [Localizing routes and user-facing text](#localizing-routes-and-user-facing-text) for exactly what changes and what never does.
2. **Docker.** Does this project need a `Dockerfile` + `docker-compose.yml`? (See "Docker".)
3. **Build mode.** Server-only (`next start`), or dual mode (server build **and** a static-export build for static hosting — Vercel, Netlify, S3+CloudFront, Azure Static Web Apps, GitHub Pages, etc.)? Dual mode only pays off when the hosting target isn't decided yet or static hosting is genuinely on the table; if it's a plain containerized service, server-only is simpler. (See "Dual build mode".)
4. Everything the basic skill already asks: project name/domain, dev port, package manager, backend URL/path convention.

Ask for any missing inputs in your final response and end the turn. Wait for the user to reply explicitly before continuing.

---

## Extended design system inventory

Beyond the basic skill's minimum (Button, Input, Select, Modal), a project at this tier ships a fuller, still-neutral set — build what the project's screens actually need from this list, not all of it speculatively:

```
components/ui/
  atoms/     Button, Input, Select, Checkbox, RadioGroup, Toggle, Tag, IconButton, Spinner, EmptyState
  molecules/ Modal, DataTable, Pagination, Toast, InlineAlert, Panel, StatCard, DonutChart
```

Two of these — `DataTable` and `Pagination` — are detailed below since they're the ones every list-heavy screen ends up needing and are worth getting right once.

### DataTable

Generic over row type, columns own their own rendering, no assumption about the data source:

```tsx
// components/ui/molecules/DataTable/DataTable.tsx
import { ReactNode } from 'react';
import EmptyState from '@/components/ui/atoms/EmptyState';
import styles from './DataTable.module.css';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T, index: number) => string | number;
  emptyMessage?: string;
}

export default function DataTable<T>({ columns, rows, getRowKey, emptyMessage = 'No records found.' }: DataTableProps<T>) {
  if (rows.length === 0) {
    return <EmptyState title={emptyMessage} />;
  }

  return (
    <table className={styles.table}>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.key}>{column.header}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={getRowKey(row, index)}>
            {columns.map((column) => (
              <td key={column.key}>{column.render ? column.render(row) : String((row as Record<string, unknown>)[column.key] ?? '')}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```
`render` per column keeps formatting logic (badges, dates, links) out of the table itself — the table only knows how to lay out whatever a column gives it.

### Pagination

Presentation-only — it owns no state, the parent decides what a page change means (a new query param, a new API call, whatever):

```tsx
// components/ui/molecules/Pagination/Pagination.tsx
import styles from './Pagination.module.css';

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export default function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <div className={styles.pagination}>
      <button type="button" disabled={page === 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
        ‹
      </button>
      {pages.map((p) => (
        <button
          key={p}
          type="button"
          className={p === page ? styles.isActive : undefined}
          onClick={() => onPageChange(p)}
        >
          {p}
        </button>
      ))}
      <button type="button" disabled={page === totalPages} onClick={() => onPageChange(page + 1)} aria-label="Next page">
        ›
      </button>
    </div>
  );
}
```

---

## Global UI state: Toast

A second Zustand store beyond the basic skill's data pattern, plus the thin-hook-facade convention worth applying to every store, not just this one:

```ts
// app/store/modules/global/useToastStore.ts
import { create } from 'zustand';

interface Toast {
  id: string;
  message: string;
}

interface ToastStore {
  toasts: Toast[];
  addToast: (message: string) => void;
  removeToast: (id: string) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  addToast: (message) => set((s) => ({ toasts: [...s.toasts, { id: Date.now().toString(), message }] })),
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
```
```ts
// hooks/useToast/useToast.ts — never consume the store directly from a component;
// go through the hook, so the store's shape can change without touching every caller.
import { useToastStore } from '@/app/store/modules/global/useToastStore';

export const useToast = () => {
  const addToast = useToastStore((state) => state.addToast);
  const removeToast = useToastStore((state) => state.removeToast);
  const toasts = useToastStore((state) => state.toasts);

  return { toasts, addToast, removeToast };
};
```
The same facade pattern applies to any other piece of UI-only state a project accumulates (a sidebar collapsed/expanded flag, a theme toggle, an active-tab selection) — one store per concern under `app/store/modules/<scope>/`, one hook facade per store, never read a store directly from a component.

---

## Docker

Multi-stage build — a heavy builder stage, a minimal `alpine` runner stage that only copies the standalone output:

```dockerfile
# Stage 1: builder
FROM node:24-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build:server

# Stage 2: runner — lean production image, only what's needed to run
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=<PORT>

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE <PORT>
CMD ["node", "server.js"]
```
```yaml
# docker-compose.yml
services:
  web:
    build: .
    ports:
      - '<PORT>:<PORT>'
    env_file:
      - .env
```
The `runner` stage only works if `next.config.ts` sets `output: 'standalone'` (see below) — that's what produces the self-contained `server.js` this Dockerfile copies.

---

## Dual build mode

Only add this if question 3 confirmed it's needed. `next.config.ts` branches on an env var; `output: 'standalone'` (server mode) and `output: 'export'` (static mode) are mutually exclusive, so the config picks exactly one per build:

```ts
import type { NextConfig } from 'next';

// Server build (Node, with API proxy + security headers) or static export
// (NEXT_STATIC_EXPORT=true, for a static host). Rewrites and server headers
// don't exist in static export, so they only live in the !isStaticExport branch.
const isStaticExport = process.env.NEXT_STATIC_EXPORT === 'true';

const nextConfig: NextConfig = {
  ...(isStaticExport && {
    output: 'export',
    distDir: 'build',
    trailingSlash: true,
    images: { unoptimized: true },
  }),

  ...(!isStaticExport && {
    output: 'standalone', // self-contained server.js, used by the Dockerfile above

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
    // axios calls use NEXT_PUBLIC_API_URL directly (see httpClient.ts), since
    // static export has no server-side rewrite at all.
    async rewrites() {
      if (!process.env.NEXT_PUBLIC_API_URL) return [];
      return [
        {
          source: '/api/v1/:path*',
          destination: `${process.env.NEXT_PUBLIC_API_URL}/api/v1/:path*`,
        },
      ];
    },
  }),
};

export default nextConfig;
```
```json
// package.json — scripts, dual mode
{
  "scripts": {
    "build": "cross-env NEXT_STATIC_EXPORT=true next build",
    "build:server": "next build"
  }
}
```
Add `cross-env` to `devDependencies`. If question 3 said "server-only", skip this whole section — keep the basic skill's plain `next.config.ts` (headers + rewrites, no `isStaticExport` branch, no `output` at all) and its single `"build": "next build"` script; there's nothing to build twice.

If the target is a specific static host, that platform's own routing/config file (a Vercel `vercel.json`, an Azure Static Web Apps `staticwebapp.config.json`, an S3+CloudFront distribution config, etc.) is a deployment-time detail for whichever host is chosen — write it if asked, but don't default to any one platform's format.

---

## Localizing routes and user-facing text

Per question 1, three independent things can follow the developer's chosen language — and one thing never does:

- **Route segment names** (folder names under `app/`) — e.g. `app/(dashboard)/contracts/page.tsx` vs. `app/(dashboard)/contratos/page.tsx`. The component imported by that `page.tsx` stays in English regardless (see the basic skill's "Naming convention" for the full route-folder-decoupled-from-component technique).
- **User-facing text** — labels, screen copy, toast/validation messages, empty-state text.
- **Log and alert messages** — anything a developer sees in the console or an error-tracking tool. This is broader than just UI copy: a `console.warn('Could not silently refresh the token.')`-style message follows the same choice.

**Never localized, regardless of the answer**: file/folder names other than route segments, component/function/variable/type names, object/interface field names, CSS Module class names, JSON/config keys, code comments. Same rule as the basic skill's naming convention — this section only extends *which categories of runtime text* follow the target language; it doesn't change what counts as code.

Example — the same toast call, both valid depending on the answer to question 1:

```ts
// English
addToast('Could not load the list. Please try again.');
```
```ts
// Portuguese
addToast('Não foi possível carregar a lista. Tente novamente.');
```
Note what didn't change: `addToast`, the store/hook names, the field name `message` inside the toast object. Only the string passed in did.

---

## Putting it all together

A list screen combining `useQuery`, `DataTable`, `Pagination`, and `useToast` for error feedback — the composition every "advanced" list screen in this architecture follows:

```tsx
// components/feature/Loans/Loans.tsx
'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import DataTable, { DataTableColumn } from '@/components/ui/molecules/DataTable';
import Pagination from '@/components/ui/molecules/Pagination';
import { useToast } from '@/hooks/useToast';
import loansService, { Loan } from '@/app/core/api/loans';

const PAGE_SIZE = 10;

const columns: DataTableColumn<Loan>[] = [
  { key: 'bookTitle', header: 'Book' },
  { key: 'borrowerName', header: 'Borrower' },
  { key: 'dueDate', header: 'Due date' },
  { key: 'status', header: 'Status', render: (row) => row.status.toUpperCase() },
];

export default function Loans() {
  const [page, setPage] = useState(1);
  const { addToast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ['loans', page],
    queryFn: () => loansService.list({ page, size: PAGE_SIZE }),
    retry: 1,
    // A query has no built-in "on error" callback in this version of TanStack
    // Query — surface failures via the query's own error state instead:
    // if (query.isError) addToast('Could not load the list. Please try again.');
  });

  if (isLoading) return null; // or a Spinner

  return (
    <div>
      <DataTable columns={columns} rows={data?.items ?? []} getRowKey={(row) => row.id} />
      <Pagination page={page} totalPages={data?.totalPages ?? 1} onPageChange={setPage} />
    </div>
  );
}
```
```ts
// app/core/api/loans.ts
import { api } from './httpClient';

export interface Loan {
  id: string;
  bookTitle: string;
  borrowerName: string;
  dueDate: string;
  status: 'active' | 'returned' | 'overdue';
}

const loansService = {
  async list(params: { page: number; size: number }): Promise<{ items: Loan[]; totalPages: number }> {
    const { data } = await api.get('/loans', { params });
    return data;
  },
};
export default loansService;
```

---

## Process (extends the basic skill's)

Same ten steps as the basic skill, with these insertions:
- Between steps 5 and 6 (design system): build whichever extra atoms/molecules from the inventory above the example feature actually needs — not the whole list speculatively.
- After step 3 (root configs): if question 2 confirmed Docker, write `Dockerfile` + `docker-compose.yml`; if question 3 confirmed dual mode, write the branching `next.config.ts` and dual `package.json` scripts instead of the basic skill's single-mode versions.
- Step 10 (validate): if Docker was requested, also run a real `docker build` and confirm the image builds before reporting the task as done — a Dockerfile that "looks right" but doesn't build doesn't count, same principle as the basic skill's typecheck/lint/build/dev-server checks.

## `ARCHITECTURE.md` additions

Beyond the basic skill's outline, add (only the ones that apply):
- **Build modes** — diagram + comparison table, if dual mode was chosen.
- **Docker** — a short diagram of the two-stage build, if Docker was chosen.
- **Global UI state inventory** — every store beyond the basic skill's data layer (toast, sidebar, etc.), one line each: what it holds, which hook facades it.

## Inviolable rules

All of the basic skill's rules apply unchanged, plus:

1. **No authentication code of any kind** — not Azure, not any other provider, not even a bypass/mock flag. If the developer asks for auth, that's explicitly out of scope for this skill; say so rather than improvising a pattern.
2. **Docker validation isn't optional once Docker is requested** — `docker build` must actually succeed before the task is reported done.
3. **The three localizable categories (routes, user-facing text, logs/alerts) are the developer's choice from question 1** — never assume English, and never assume the target language, for any of them independently.
