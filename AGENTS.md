# Agent Instructions

## Repository

- **Project:** `si-akoor` (Sistem Informasi Apel dan Koordinasi).
- **Architecture:** Full-stack React Router v8.5 in Framework Mode with Express 5 (`server.mjs`), powered by Vite v8, React 19, and Tailwind CSS v4.
- **Runtime:** Node.js `>=26.15.0` (Debian Slim container runtime: `node:26.15.1-slim` for `onnxruntime-node` `glibc` support).
- **Database:** PostgreSQL 16 (Alpine) via discrete credentials and Drizzle ORM (`postgres` driver).
- **Design System:** Locked visual tokens and component archetypes in [`DESIGN.md`](./DESIGN.md).

---

## Directory Structure & Responsibilities

```text
.
├── .github/workflows/     # CI/CD release deployment workflow (deploy.yml)
├── app/
│   ├── components/
│   │   ├── apel/          # Apel list/detail views, audio & hybrid Gemini/Whisper transcript panel, sparse attendance table, and Create/Edit/Delete dialogs
│   │   ├── auth/          # LoginCard form component with Zod validation & Sonner feedback
│   │   ├── home/          # Landing page sections & presentation widgets (hero, features, simulator, etc.)
│   │   ├── layout/        # Structural layout blocks (navbar, footer, sidebar/)
│   │   ├── overview/      # Admin overview widgets (overview-kpis, overview-trend-chart, draft-apel-card, overview-attendance-table)
│   │   ├── settings/      # Account settings sidebar, role-aware profile form, and password form
│   │   ├── shared/        # Shared cross-feature UI helpers (attendance-badge.ts, brand-logo.tsx, department-badge.ts, ui-classes.ts)
│   │   ├── survey/        # Employee survey form, admin analytics, table, and detail dialog
│   │   ├── users/         # Admin user management table, UserActionDialogs, user detail sections (user-detail-header, user-detail-info, user-detail-sessions), and Create/Edit/Reset/Toggle/Delete dialogs
│   │   └── ui/            # shadcn/ui primitives (alert-dialog, button, badge, calendar, checkbox, date-picker, dialog, dropdown-menu, empty, popover, select, sheet, sonner, table, etc.)
│   ├── constants/         # Static constants & datasets (apel.ts, dashboard.ts, home.ts, navigation.ts, survey.ts, table.ts, users.ts)
│   ├── db/
│   │   ├── migrations/    # Generated Drizzle SQL migrations and metadata snapshots
│   │   ├── schema/        # Drizzle table schema definitions (*.ts)
│   │   └── index.server.ts# Drizzle client singleton with discrete credentials
│   ├── hooks/             # Custom React client hooks (use-count-up.ts, use-reveal.ts)
│   ├── layouts/           # Route shell layouts with <Outlet /> (home-layout.tsx, auth-layout.tsx, settings-layout.tsx, dashboard-layout.tsx)
│   ├── lib/               # Utility helpers (apel.ts, apel.server.ts, apel-audio.server.ts, apel-transcription.server.ts, auth.server.ts, cn(), escapeLikePattern(), formatUnixTimestamp(), getInitials(), stripIndonesianNameAffixes(), clipboard.ts, overview.ts, overview.server.ts, password.server.ts, session.server.ts, settings.server.ts, surveys.server.ts, users.server.ts, logger.server.ts)
│   ├── middleware/        # React Router 8 server middlewares (logger.server.ts, auth.server.ts)
│   ├── routes/            # Route modules (home.tsx, auth/{login,logout}.tsx, settings/{index,profile,password}.tsx, dashboard/{apel,apel-detail,apel-audio}.tsx, dashboard/admin/{overview,surveys,users,user-detail}.tsx, dashboard/employee/{overview,survey}.tsx)
│   ├── schema/            # Zod validation schemas (apel.ts, auth.ts, employee-seed.ts, settings.ts, survey.ts, user-management.ts)
│   ├── types/             # Shared TypeScript interfaces & types (apel.ts, auth.ts, home.ts, layout.ts, overview.ts, settings.ts, survey.ts, users.ts)
│   ├── app.css            # Tailwind CSS v4 imports, theme tokens & shadcn variables
│   ├── root.tsx           # Root document layout, HTML shell, and global middleware
│   └── routes.ts          # Route manifest & URL configuration
├── docs/                  # Project plans & internal documentation
├── public/                # Static assets (apple-touch-icon.png, favicon.ico, favicon.svg, logo.svg, og-image.jpg)
├── scripts/
│   ├── data/
│   │   └── employees.csv      # Bundled sample employee dataset (RFC 4180 CSV)
│   ├── db.ts                  # Shared PostgreSQL / SSH tunnel connection helper
│   ├── migrate.ts             # Programmatic migration runner (supports local & SSH tunnel)
│   ├── seed-admin.ts          # Idempotent admin account seeder
│   ├── seed-apel.ts           # Idempotent local sample apel session seeder
│   ├── seed-employees.test.ts # Unit tests for CSV parsing & file selector
│   ├── seed-employees.ts      # CSV-backed employee seeder with --file opt-in
│   ├── seed-surveys.ts        # Idempotent local sample survey seeder
│   ├── seed-user.test.ts      # Unit tests for seed password resolution & policy enforcement
│   ├── seed-user.ts           # Shared transactional seed helper, defaults & policy guards
│   ├── seed.ts                # Master database seeder
│   └── tunnel.ts              # SSH port forwarding utility (ssh2)
├── .gitattributes         # LF line-ending enforcement
├── compose.yaml           # Container configuration for PostgreSQL
├── DESIGN.md              # Locked UI design system tokens & archetypes
├── Dockerfile             # Multi-stage production container
├── drizzle.config.ts      # Drizzle Kit configuration (PostgreSQL dialect)
├── Makefile               # Developer task automation
├── server.mjs             # Production Express 5 server (trust proxy & ALLOWED_ACTION_ORIGINS)
└── README.md              # Project overview and run guides
```

---

## Rules of Thumb & Engineering Directives

### 1. Routing & Route Modules (React Router Framework Mode)

- **Official Documentation & Reference:** [React Router Docs](https://reactrouter.com/home).
- Define all routes in [`app/routes.ts`](./app/routes.ts) using `@react-router/dev/routes` helpers (`index`, `route`, `layout`, `prefix`).
- Wrap route groups inside persistent layout shells using `layout()`:
  ```tsx
  layout('layouts/auth-layout.tsx', [
    route('auth/login', 'routes/auth/login.tsx'),
    route('auth/logout', 'routes/auth/logout.tsx'),
  ]),
  ```
- Route files must live inside [`app/routes/`](./app/routes/).
- Keep route modules thin (orchestration only: `middleware`, `loader`, `action`, `meta`, and composing domain widgets). Decompose large sections, repeated markup/rows, and multi-dialog stacks into `app/components/<domain>/`.
- Route-level code splitting is **automatic**; do not wrap route modules with manual `React.lazy()`.
- Always import and type route functions using auto-generated types from `./+types/<route-filename>`:
  ```tsx
  import type { Route } from './+types/home';
  export const meta: Route.MetaFunction = () => [...];
  export async function loader({ request }: Route.LoaderArgs) { ... }
  export async function action({ request }: Route.ActionArgs) { ... }
  export default function Home({ loaderData }: Route.ComponentProps) { ... }
  ```
- Use React Router `<Link>` and `<NavLink>` for client-side navigation (e.g. `<Link to="/auth/login">`). Use hash anchor links for in-page section scrolling (e.g. `<Link to="/#simulator">`). Never use raw HTML `<a href="...">` for internal routes or anchor jumps to prevent full-page browser reloads.
- Use `useNavigation().state` in [`app/root.tsx`](./app/root.tsx) for page transition indicators. The root document sets `<html lang="id">` for Indonesian accessibility and screen reader fidelity.
- Use `HydrateFallback` for routes requiring client-side initialization skeletons.

### 2. Layout Architecture (`app/layouts/` vs `app/components/layout/`)

- **`app/layouts/` (Route Layout Shells)**:
  - Registered via `layout(...)` in `app/routes.ts`.
  - Must render React Router v8 `<Outlet />` to host active child routes.
  - Hosts persistent page chrome (`Navbar`, `Footer`) and global layout-level providers (such as Sonner's `<Toaster />`).
  - Example: [`app/layouts/home-layout.tsx`](./app/layouts/home-layout.tsx).
- **`app/components/layout/` (Structural Layout Blocks)**:
  - Reserved for reusable visual layout blocks: `Navbar`, `Footer`, `Sidebar`, `Breadcrumbs`.
  - Complex layout widgets decompose into subdirectories (e.g., `app/components/layout/sidebar/`).
  - Consumed by route layouts across the application.
  - Navigation links must map from centralized constants in [`app/constants/navigation.ts`](./app/constants/navigation.ts) (`TOP_NAV_LINKS`, `NAV_LINKS`) as the single source of truth.

### 3. Components Organization & shadcn/ui

- **`app/components/ui/`**: Reserved exclusively for official shadcn/ui primitives (`AlertDialog`, `Button`, `Sonner`, `Calendar`, `DatePicker`, `Dialog`, `DropdownMenu`, `Empty`, `Popover`, `Select`, `Sheet`, `Table`, `Input`, `Avatar`, `Badge`, `Card`, `Checkbox`, `Label`, `Accordion`, `Tooltip`).
  - **Official Component Documentation & Source Reference:** [shadcn/ui Components](https://ui.shadcn.com/docs/components).
  - **Strict rule against custom primitives:** Never invent or build custom primitive components by yourself (e.g. manual dropdowns, floating menus, custom backdrops, or bespoke select boxes). Always refer to and install official shadcn/ui component specifications backed by `@radix-ui` primitives.
  - **Standard Date Picker (`date-picker.luca-felix.com`):** Never use native HTML `<input type="date">` or custom date-picker widgets. Always use `<DatePicker />` ([`app/components/ui/date-picker.tsx`](./app/components/ui/date-picker.tsx)) built on the [`date-picker.luca-felix.com`](https://date-picker.luca-felix.com/) `Calendar` ([`app/components/ui/calendar.tsx`](./app/components/ui/calendar.tsx), `react-day-picker` v9 with year-view switcher) and shadcn `Popover` ([`app/components/ui/popover.tsx`](./app/components/ui/popover.tsx)) for all date selection inputs.
  - **Standard Empty State (`Empty`):** Use shadcn `<Empty />` (`Empty`, `EmptyHeader`, `EmptyMedia`, `EmptyTitle`, `EmptyDescription`, `EmptyContent` in [`app/components/ui/empty.tsx`](./app/components/ui/empty.tsx)) for empty states across cards, session lists, and data tables instead of ad-hoc `<p>` or plain-text `<TableCell>` placeholders.
  - Standard shadcn primitives use `React.forwardRef` and are excluded from React 19 ref refactorings.
  - When adapting styling, use the `cn()` utility (`app/lib/utils.ts`) at the component call site or configure custom primitive defaults.
- **`app/components/<domain>/`**: Domain/page presentation widgets belong in domain folders (e.g., `app/components/home/` contains `hero-section.tsx`, `features-section.tsx`, `simulator-section.tsx`, `comparison-section.tsx`, `divisions-section.tsx`, `faq-section.tsx`, `cta-section.tsx`).
- **`app/components/shared/`**: Reusable custom components utilized by two or more distinct features/routes, plus shared Tailwind class constants (`ui-classes.ts`, `department-badge.ts`) so Tailwind compiler extraction stays reliable while avoiding repeated class strings across routes/components.
- **`app/types/<domain>.ts`**: Mandatory home for shared cross-module domain DTOs, query interfaces, action response payloads, and outlet contexts (e.g., `app/types/auth.ts`, `app/types/users.ts`, `app/types/survey.ts`, `app/types/layout.ts`). Client modules (`app/components/`, `app/layouts/`) must **never** `import type` from `*.server.ts`. Keep Zod `z.infer` input types in `app/schema/*`, `as const` derived unions in `app/constants/*`, server-only internals in `*.server.ts`, and private component `*Props` co-located.
- **`app/constants/<domain>.ts`**: Mandatory home for pure data constants (labels, options, static table columns, and cross-domain pagination/filter defaults in [`app/constants/table.ts`](./app/constants/table.ts)). Never cross-import generic constants from another domain's constant file (e.g., survey importing from `constants/users.ts`), and never store Tailwind CSS classes inside `app/constants/`.

### 4. Global Toast Notifications (Sonner)

- Standardized on **shadcn `sonner`** via `<Toaster position="bottom-right" richColors />` mounted once inside [`app/layouts/home-layout.tsx`](./app/layouts/home-layout.tsx).
- Never build custom floating toast containers or pass toast state down through prop drilling.
- Dispatch toast notifications imperatively from anywhere:
  ```typescript
  import { toast } from 'sonner';

  toast.success('Presensi Apel Berhasil!', {
    description: 'Lokasi Anda tercatat di radius Halaman Kantor DPRD Kab. Tapin.',
  });
  ```

### 5. Tailwind CSS v4 & Canonical Classes (`suggestCanonicalClasses`)

- **Strictly enforce canonical classes**: Never use arbitrary bracket classes when standard Tailwind v4 utilities or project tokens exist:
  - Use `min-h-dvh` instead of arbitrary `min-h-[100dvh]` or `min-h-screen`.
  - Use `rounded-4xl` instead of arbitrary `rounded-[2rem]`.
  - Use project theme tokens (`bg-paper`, `bg-paper-dark`, `text-ink`, `text-ink-muted`, `border-rule`, `bg-accent-amber`, `text-accent-indigo`, `text-status-green`) or semantic Tailwind scales (`border-neutral-200`, `bg-neutral-900`) instead of raw hex values.
  - Use `text-2xs` (`0.625rem` / `10px`) instead of arbitrary `text-[10px]`.
  - Use `text-xs-tight` (`0.6875rem` / `11px`) instead of arbitrary `text-[11px]`.
  - Use standard typography scales instead of arbitrary pixel values where standard scales fit.
- Design tokens and shadcn custom properties are mapped in `:root` and `@theme inline` in [`app/app.css`](./app/app.css).

### 6. Avoid Barrel Files (`bundle-barrel-imports`)

- **Do not create single re-export `index.ts` files** (e.g. `app/middleware/index.ts` or `app/db/schema/index.ts`).
- Consumers must import directly from module files:
  - `import { requestLogger } from '@/middleware/logger.server';`
  - `import { users } from '~/db/schema/schema';`
  - `import * as schema from './schema/schema';`
- This ensures maximum tree-shaking efficiency and avoids bundle bloat.

### 7. JSX & Conditional Rendering (`rendering-conditional-render`)

- Never use `&&` for conditional JSX rendering when the condition can be a number, string, or falsy primitive (`{count && <Badge />}` can render `0`).
- Always use explicit ternary expressions:
  ```tsx
  {
    error ? <ErrorMessage message={error} /> : null;
  }
  {
    stack ? (
      <pre>
        <code>{stack}</code>
      </pre>
    ) : null;
  }
  ```

### 8. TypeScript Best Practices (`typescript-advanced-types`)

- Avoid double unsafe casting (`globalThis as unknown as { ... }`).
- For global singletons, use ambient declarations:
  ```typescript
  declare global {
    var __postgresClient: postgres.Sql | undefined;
  }
  ```
- Use type guards (`instanceof`, `typeof`, discriminated unions) instead of unchecked type assertions:
  ```typescript
  const status = response instanceof Response ? response.status : 200;
  ```
- **No deprecated `FormEvent` in React 19**: In React 19 (`@types/react`), `FormEvent` is deprecated because standard DOM has no generic "FormEvent". Never use `FormEvent` or `React.FormEvent`. Always use concrete event types matching the exact event target and action:
  - Form submission: `React.SubmitEvent<HTMLFormElement>` (or `SubmitEvent<HTMLFormElement>`)
  - Input changes: `React.ChangeEvent<HTMLInputElement>` (or `HTMLTextAreaElement`, `HTMLSelectElement`)
  - Text input events: `React.InputEvent<HTMLInputElement>`
  - Generic synthetic events: `React.SyntheticEvent<Element>`
- **Timer & Async Cleanup in Components**: Always track asynchronous timers (`setTimeout`, `setInterval`) with `useRef` and clear them inside a `useEffect` cleanup return function to avoid memory leaks or state updates after unmount.

### 9. Database & Drizzle ORM

- **No `DATABASE_URL`**: Never introduce monolithic connection strings. The project uses discrete environment variables:
  `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_HOST_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`.
- Drizzle schemas live in [`app/db/schema/`](./app/db/schema/) and are registered directly with the client in [`app/db/index.server.ts`](./app/db/index.server.ts).
- Migrations are generated into `app/db/migrations/` via `npm run db:generate` (`make db-generate`).
- Migrations support SSH tunneling for remote deployment:
  - Local migration: `make db-migrate` (or `npm run db:migrate`)
  - Remote migration over SSH: `make db-migrate ssh=true` (or `npm run db:migrate -- --ssh`)
  - SSH tunnel credentials use `SSH_*` and `SSH_POSTGRES_*` variables in `.env`.

### 10. Containerization, Compose & CI/CD

- Default local container engine is **Podman**.
- `compose.yaml` services: `postgres` service on top attached to `si-akoor-net` network with persistent volume `postgres-data`.
- In repository `compose.yaml`, the `app` service is kept commented out for local database-only development, and uncommented on the VPS for full-stack orchestration.
- **Full-Stack Container Architecture:** The application image (`Dockerfile`) uses `node:26.15.1-slim` (Debian `glibc`, required by `onnxruntime-node` for local Whisper / hybrid fallback transcription) running `node ./server.mjs` (Express 5 with `trust proxy` enabled and `ALLOWED_ACTION_ORIGINS` defaulting to `siakoor.tapinkab.go.id` alongside optional env overrides) on port `3000` under `NODE_ENV=production`. Node.js acts as the native web server; do not bundle Nginx inside the container.
- **CI/CD Deployment:** Automated GitHub Actions workflow (`.github/workflows/deploy.yml`) builds and publishes container images to GHCR (`ghcr.io/<repo>/app`) on release tags (`v*.*.*`) or manual dispatch, and deploys via SSH using Podman.
- Makefile supports switching engine:
  - Default: `make compose-up` / `make compose-down` (executes `podman compose`)
  - Docker: `make compose-up engine=docker` / `make compose-down engine=docker` (executes `docker compose`)

### 11. Minimalism & YAGNI (`ponytail`)

- Follow the simplicity ladder:
  1. Does this need to exist? (Skip speculative code).
  2. Does an existing helper/type in this repo solve it?
  3. Does standard library or native platform solve it?
  4. Does an installed package solve it?
  5. Shortest diff wins.
- Do not create empty boilerplate, placeholder types, or unrequested scaffolding.

### 12. Git Commits (`caveman-commit`)

- Follow Conventional Commits format: `<type>(<scope>): <summary>`
- Types: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `chore`, `build`, `ci`, `style`, `revert`.
- Imperative mood, ≤50-72 characters, no trailing period.
- No AI attribution, no filler. Body only for breaking changes or non-obvious rationale.

### 13. Form Validation & Zod Schemas (`app/schema/`)

- **Mandatory Zod Validation:** All application forms (authentication, attendance, coordination, user management) MUST be validated using Zod schemas located in [`app/schema/`](./app/schema/) (e.g., `app/schema/auth.ts`).
- **End-to-End Validation:**
  - **Server-Side:** Route `action` functions must validate raw `FormData` via `schema.safeParse()`. If invalid, return HTTP status `400` with structured `fieldErrors` (`{ [fieldName]: errorMessage }`).
  - **Client-Side:** Forms must validate on submit with `schema.safeParse()` for instant feedback and clear errors on input change.
- **Field-Level Error Rendering:**
  - Render error messages directly below the corresponding input field (`text-xs font-semibold text-rose-500`).
  - Highlight the input border when an error exists (`border-rose-500 focus-visible:ring-rose-500`).
  - Set `aria-invalid="true"` and `aria-describedby="<field>-error"` for accessibility.
  - Never rely solely on generic top banners or browser native tooltips (`noValidate` recommended on `<Form>`).

---

## Verification & Quality Gates

Before pushing code or claiming completion, execute all quality gates:

```bash
# 1. Format with Prettier
npm run format
npm run format:check

# 2. Lint with ESLint 10
npm run lint

# 3. Type check React Router types & TypeScript
npm run typecheck

# 4. Production build check
npm run build

# 5. Unit tests (node:test via tsx)
npm test
```
