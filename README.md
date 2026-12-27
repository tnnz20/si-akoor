# SI-AKOOR

Sistem Informasi Apel dan Koordinasi — Sekretariat DPRD Kabupaten Tapin (`v1.0.1`).

---

## Stack

- **Framework & Server:** React Router v8.5 (Framework Mode), Express 5 (`server.mjs`)
- **UI & Styling:** React v19, Tailwind CSS v4, shadcn/ui, Lucide React
- **Database & ORM:** PostgreSQL 16 (Alpine), Drizzle ORM (`drizzle-orm`, `drizzle-kit`), `postgres` (Postgres.js)
- **Tooling:** Vite v8, TypeScript 6.0, ESLint 10, Prettier
- **Logging & Validation:** Winston, Zod v4
- **Audio & Transcription:** Local MP3/WAV storage + HTTP Range streaming, hybrid Gemini REST (`gemini-3.8-flash`, Indonesian & Bahasa Banjar) + local Whisper fallback (`@huggingface/transformers`, `onnx-community/whisper-base`), `mpg123-decoder` (WASM), `wavefile`
- **Infrastructure:** Podman / Docker Compose, Node.js `26.15.1-slim` container (`Dockerfile`), SSH tunnel migration runner, GitHub Actions (`.github/workflows/deploy.yml`)

---

## Project Structure

```text
.
├── .github/workflows/       # CI/CD release deployment workflow (deploy.yml)
├── app/
│   ├── components/          # Presentation & UI components
│   │   ├── apel/            # Apel list/detail views, audio & hybrid Gemini/Whisper transcript panel, sparse attendance table & Create/Edit/Delete dialogs
│   │   ├── auth/            # LoginCard form component with Zod validation & Sonner feedback
│   │   ├── home/            # Landing page sections & bento widgets
│   │   ├── layout/          # Navbar, Footer & dashboard sidebar/ blocks
│   │   ├── overview/        # Admin overview widgets (overview-kpis, overview-trend-chart, draft-apel-card, overview-attendance-table)
│   │   ├── settings/        # Account settings sidebar, profile form (role-aware), and password form
│   │   ├── shared/          # Shared UI helpers & cross-feature components (attendance-badge, brand-logo, department-badge, ui-classes)
│   │   ├── survey/          # Employee survey form, admin analytics, table & detail dialog
│   │   ├── users/           # Admin user management table, UserActionDialogs, user detail sections (user-detail-header, user-detail-info, user-detail-sessions) & Create/Edit/Reset/Toggle/Delete dialogs
│   │   └── ui/              # shadcn/ui primitives (alert-dialog, button, badge, calendar, checkbox, date-picker, dialog, dropdown-menu, empty, popover, select, sheet, sonner, table, etc.)
│   ├── constants/           # App & domain constants (apel, dashboard, home, navigation, survey, table, users)
│   ├── db/
│   │   ├── migrations/      # Generated Drizzle SQL migrations
│   │   ├── schema/          # PostgreSQL table definitions (schema.ts)
│   │   └── index.server.ts  # Drizzle client singleton
│   ├── hooks/               # Custom React hooks (use-count-up, use-reveal)
│   ├── layouts/             # Persistent route shells with <Outlet /> (home-layout, auth-layout, settings-layout, dashboard-layout)
│   ├── lib/                 # Shared & server helpers (apel, apel.server, apel-audio.server, apel-transcription.server, auth.server, cn, escapeLikePattern, formatUnixTimestamp, getInitials, stripIndonesianNameAffixes, clipboard, overview, overview.server, password.server, session.server, settings.server, surveys.server, users.server, logger.server)
│   ├── middleware/          # React Router server middleware (logger.server, auth.server)
│   ├── routes/              # Route modules (home, auth/{login,logout}, settings/{index,profile,password}, dashboard/{apel,apel-detail,apel-audio}, dashboard/admin/{overview,surveys,users,user-detail}, dashboard/employee/{overview,survey})
│   ├── schema/              # Zod validation schemas (apel.ts, auth.ts, employee-seed.ts, settings.ts, survey.ts, user-management.ts)
│   ├── types/               # Shared TypeScript interfaces & types (apel, auth, home, layout, overview, settings, survey, users)
│   ├── app.css              # Tailwind CSS v4 theme tokens & shadcn variables
│   ├── root.tsx             # Root HTML shell (lang="id") & global middleware
│   └── routes.ts            # Route manifest configuration
├── docs/                    # Project plans & internal documentation
├── public/                  # Static assets (apple-touch-icon.png, favicon.ico, favicon.svg, logo.svg, og-image.jpg)
├── scripts/
│   ├── data/
│   │   └── employees.csv      # Bundled sample employee dataset (RFC 4180 CSV)
│   ├── db.ts                  # Shared PostgreSQL / SSH tunnel connection helper
│   ├── migrate.ts             # Drizzle migration runner (local & SSH tunnel)
│   ├── seed-admin.ts          # Idempotent admin account seeder
│   ├── seed-apel.ts           # Idempotent local sample apel session seeder
│   ├── seed-employees.test.ts # Unit tests for CSV parsing & file selector
│   ├── seed-employees.ts      # CSV-backed employee seeder with --file opt-in
│   ├── seed-surveys.ts        # Idempotent local sample survey seeder
│   ├── seed-user.test.ts      # Unit tests for seed password resolution & policy enforcement
│   ├── seed-user.ts           # Shared transactional seed helper, defaults & policy guards
│   ├── seed.ts                # Master database seeder
│   └── tunnel.ts              # SSH port forwarder (ssh2)
├── .env.example             # Environment template
├── .gitattributes           # LF line-ending enforcement
├── AGENTS.md                # AI agent & engineering guidelines
├── compose.yaml             # Podman / Docker Compose configuration
├── DESIGN.md                # Locked UI design system tokens & archetypes
├── Dockerfile               # Multi-stage production container (node:26.15.1-slim)
├── drizzle.config.ts        # Drizzle Kit configuration
├── Makefile                 # Developer task automation
├── package.json             # Dependencies and npm scripts
├── react-router.config.ts   # React Router SSR configuration
├── server.mjs               # Production Express 5 server (trust proxy & ALLOWED_ACTION_ORIGINS)
└── README.md
```

---

## Prerequisites

- **Node.js:** `v26.15.0` or newer
- **npm:** `v10` or newer
- **Podman** (default) or **Docker & Docker Compose**
- **GNU Make:** Optional (for `make` shortcuts)

---

## How to Run This Project

### 1. Set Up Environment

```bash
cp .env.example .env
```

Review `.env` and configure `PORT`, `LOG_LEVEL`, `JWT_SECRET` (minimum 32 characters; required in production, dev fallback used locally), optional `JWT_ACCESS_TTL_SECONDS` / `JWT_REFRESH_TTL_SECONDS` / `JWT_REFRESH_REMEMBER_TTL_SECONDS` overrides (defaults: `900`, `86400`, `2592000`), discrete `POSTGRES_*` credentials, optional `APEL_AUDIO_DIR` / `APEL_AUDIO_MAX_BYTES` / `TRANSCRIPTION_PROVIDER` (`hybrid | gemini | whisper | disabled`) / `GEMINI_API_KEY` / `GEMINI_MODEL` / `GEMINI_TRANSCRIPTION_PROMPT` / `WHISPER_ENABLED` / `WHISPER_MODEL` / `WHISPER_CACHE_DIR` settings for local audio storage and hybrid Gemini + local Whisper transcription, and optional `ALLOWED_ACTION_ORIGINS` (for custom reverse-proxy hosts; `siakoor.tapinkab.go.id` is enabled by default in `server.mjs`). Leave `SSH_*` / `SSH_POSTGRES_*` blank unless running remote `--ssh` migrations or seed commands.

### 2. Start PostgreSQL Container

```bash
# Default uses Podman:
make compose-up

# Or with Docker:
make compose-up engine=docker
```

### 3. Install Dependencies

```bash
make install
# or: npm install
```

### 4. Run Database Migrations

```bash
make db-migrate
# or: npm run db:migrate

# Remote DB over SSH tunnel:
make db-migrate ssh=true
```

### 5. Seed Database

```bash
# Seed admin + bundled sample employees (scripts/data/employees.csv) + sample surveys + sample apel sessions locally:
make db-seed
# or: npm run db:seed

# Seed sample surveys only (idempotent; skipped on --ssh / production unless --allow-sample-seed):
make db-seed-surveys
# or: npm run db:seed:surveys

# Seed sample apel sessions only (idempotent; skipped on --ssh / production unless --allow-sample-seed):
make db-seed-apel
# or: npm run db:seed:apel

# Seed employees only from bundled CSV or a custom CSV file (validated via app/schema/employee-seed.ts):
make db-seed-employees
make db-seed-employees file=path/to/employees.csv
make db-seed file=path/to/employees.csv

# Seed admin account only (skips existing credentials by default):
make db-seed-admin
# Reset existing admin credentials/profile from .env intentionally:
make db-seed-admin force=true

# Remote DB over SSH tunnel (requires explicit ADMIN_PASSWORD / DEFAULT_USER_PASSWORD in env;
# .env.example leaves passwords blank, and bundled sample employees, sample surveys & sample apel sessions are skipped unless --allow-sample-seed is passed):
make db-seed ssh=true
make db-seed-admin ssh=true
make db-seed-employees ssh=true file=path/to/employees.csv
make db-seed-surveys ssh=true
make db-seed-apel ssh=true
```

### 6. Start Development or Production Server

```bash
# Development server (http://localhost:5173)
make dev

# Production build & server (http://localhost:3000)
make build
make start
```

---

## Available Commands (Makefile)

| Makefile Target                                             | Underlying Command                                                  | Description                                                                         |
| :---------------------------------------------------------- | :------------------------------------------------------------------ | :---------------------------------------------------------------------------------- |
| `make install`                                              | `npm install`                                                       | Install npm dependencies                                                            |
| `make dev`                                                  | `npm run dev`                                                       | Start React Router dev server on port `5173`                                        |
| `make build`                                                | `npm run build`                                                     | Build production client and server bundles                                          |
| `make start`                                                | `npm run start`                                                     | Start production Express server (`node ./server.mjs`)                               |
| `make typecheck`                                            | `npm run typecheck`                                                 | Generate React Router types and run `tsc`                                           |
| `make lint`                                                 | `npm run lint`                                                      | Run ESLint checks                                                                   |
| `make lint-fix`                                             | `npm run lint:fix`                                                  | Auto-fix ESLint issues                                                              |
| `make format`                                               | `npm run format`                                                    | Format files with Prettier                                                          |
| `make format-check`                                         | `npm run format:check`                                              | Check Prettier formatting                                                           |
| `make compose-up [engine=docker]`                           | `podman compose up -d`                                              | Start Compose PostgreSQL container (default: `podman`)                              |
| `make compose-down [engine=docker]`                         | `podman compose down`                                               | Stop Compose services (default: `podman`)                                           |
| `make db-generate`                                          | `npm run db:generate`                                               | Generate Drizzle SQL migration files                                                |
| `make db-migrate [ssh=true]`                                | `npm run db:migrate [-- --ssh]`                                     | Apply Drizzle migrations locally or over SSH                                        |
| `make db-push`                                              | `npm run db:push`                                                   | Push schema changes directly without migration files                                |
| `make db-seed [ssh=true] [file=<path>] [force=true]`        | `npm run db:seed [-- --ssh --file <path> --force-update]`           | Run database seeders (skips bundled sample CSV, surveys & apel on remote/prod)      |
| `make db-seed-admin [ssh=true] [force=true]`                | `npm run db:seed:admin [-- --ssh --force-update]`                   | Seed admin account only (`force=true` resets existing from `.env`)                  |
| `make db-seed-employees [ssh=true] [file=<p>] [force=true]` | `npm run db:seed:employees [-- --ssh --file <path> --force-update]` | Seed employees from CSV (defaults to `scripts/data/employees.csv`)                  |
| `make db-seed-surveys [ssh=true] [allow_sample=true]`       | `npm run db:seed:surveys [-- --ssh --allow-sample-seed]`            | Seed idempotent local sample surveys (skipped on remote/prod unless opted in)       |
| `make db-seed-apel [ssh=true] [allow_sample=true]`          | `npm run db:seed:apel [-- --ssh --allow-sample-seed]`               | Seed idempotent local sample apel sessions (skipped on remote/prod unless opted in) |
| `make db-studio`                                            | `npm run db:studio`                                                 | Launch Drizzle Studio (`https://local.drizzle.studio`)                              |

---

## CI/CD & Deployment (GitHub Actions)

The repository includes an automated deployment workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) that builds a production container image, pushes it to GitHub Container Registry (GHCR), and deploys it to your VPS over SSH.

### 1. Deployment Triggers

- **Git Tag:** Pushing any release tag matching `v*.*.*` (e.g. `v1.0.0`).
- **Manual Dispatch:** In the GitHub repository, navigate to **Actions** > **Deploy Application** > **Run workflow** (specifying optional version tag).

### 2. Required GitHub Repository Secrets

Configure the following secrets in **Settings** > **Secrets and variables** > **Actions**:

| Secret           | Description                             | Example                                  |
| :--------------- | :-------------------------------------- | :--------------------------------------- |
| `SSH_HOST`       | VPS IP address or domain                | `203.0.113.10`                           |
| `SSH_PORT`       | SSH port (defaults to 22)               | `22`                                     |
| `SSH_USER`       | SSH user                                | `ubuntu`                                 |
| `SSH_KEY`        | SSH private key (Ed25519 or RSA)        | `-----BEGIN OPENSSH PRIVATE KEY-----...` |
| `SSH_PASSPHRASE` | _(Optional)_ SSH private key passphrase |                                          |
| `DEPLOY_PATH`    | Deployment path on the remote VPS       | `/opt/si-akoor`                          |

### 3. VPS Setup Instructions

On the remote server:

1. Clone or copy the repository to `DEPLOY_PATH` (e.g., `/opt/si-akoor`).
2. Set up your production `.env` file with discrete `POSTGRES_*` credentials, `NODE_ENV=production`, and `ALLOWED_ACTION_ORIGINS` if serving behind additional proxy hosts beyond `siakoor.tapinkab.go.id`.
3. In `compose.yaml`, uncomment the `app` service block to enable the application container (keeping port `3000` bound to `127.0.0.1` or firewalled behind Nginx/Caddy so external clients cannot spoof `X-Forwarded-*` headers directly).
4. The deployment workflow will automatically:
   - Pull the new container image (`ghcr.io/<owner>/si-akoor/app:<tag>`) via `podman compose`.
   - Gracefully restart the `app` container via `podman compose`.
   - Clean up dangling images (`podman image prune -f`).
