# ATL Desk

**ATL Desk** is an offline-ready ERP & Field Operations dashboard built with Next.js 16, `shadcn/ui` (`base-mira` / Base UI), Turso (libSQL), Drizzle ORM, Better Auth, Backblaze B2, and Cloudflare Workers via OpenNext.

## Tech Stack

- **Runtime & Package Manager:** Bun (`bun`, `bunx --bun`)
- **Framework:** Next.js 16 (App Router, React 19, TypeScript)
- **UI:** `shadcn/ui` (`base-mira` + `@base-ui/react`) with Tailwind CSS v4
  - Desktop: Fixed collapsible left sidebar + sticky header (`components/dashboard/app-shell.tsx`)
  - Mobile: Sticky header + fixed bottom navigation bar for field users
  - Theme: Light/dark toggle with View Transitions API (`components/theme-toggle.tsx`, hotkey `D`)
  - Tables: Unified `DataTable` with row checkboxes, bulk `Actions (N)` (Print, Thermal Print, CSV, XLSX, Delete), `Filter` popover (Calendar date range + category/status), sorting, 10-row default dynamic pagination, and 3-dot row actions
- **PWA:** Web App Manifest (`app/manifest.ts`) + Service Worker (`public/sw.js`) + Offline page (`app/offline/page.tsx`)
- **Thermal Printing:** Mate Technologies `mate.bluetoothprint` (`<BAF>` markup, Android Web Share / Intent, and compact HTML slip printing in `lib/exports/thermal-print.ts`)
- **Database & ORM:** Turso (`@libsql/client/web`) + Drizzle ORM (`db/index.ts`, `db/schema.ts`)
- **Auth & RBAC:** Better Auth (`lib/auth.ts`, `lib/auth-client.ts`, `lib/rbac.ts`) with 12 roles using Drizzle SQLite adapter
- **Backups / Files:** Backblaze B2 via S3-compatible API (`aws4fetch` in `lib/storage/b2.ts`)
- **Exports:** CSV (`lib/exports/csv.ts`), Excel `.xlsx` with `SUM` formulas (`lib/exports/xlsx.ts`), and Project PDF reports (`lib/exports/pdf.ts`)
- **Hosting:** Cloudflare Workers via `@opennextjs/cloudflare` (`open-next.config.ts`, `wrangler.jsonc`)

## Directory Structure

```text
atl-desk/
├── app/
│   ├── api/
│   │   ├── auth/[...all]/route.ts          # Better Auth catch-all handler
│   │   ├── construction/route.ts           # Projects, brick requirements & mason tokens API
│   │   ├── manufacturing/route.ts          # Tokens, deliveries & day-wage works API
│   │   ├── profiles/route.ts               # User profiles & RBAC API (supports ?compact=1)
│   │   ├── settings/brick-costs/route.ts   # Manufacturing, day-wage, delivery & driver load rates API
│   │   └── transport/route.ts              # Factories, drivers, vehicles & transport loads API
│   ├── construction/                       # Construction Business page & loading skeleton
│   ├── manufacturing/                      # Manufacturing Business page & loading skeleton
│   ├── offline/page.tsx                    # PWA offline fallback route
│   ├── profiles/                           # Profiles & 12-Role RBAC page & loading skeleton
│   ├── settings/                           # Settings page & loading skeleton
│   ├── transport/                          # Transport Business page & loading skeleton
│   ├── globals.css                         # Theme tokens, semantic status colors, view transitions
│   ├── layout.tsx                          # Root layout, TooltipProvider, PwaRegister
│   ├── loading.tsx                         # Dashboard route skeleton
│   ├── manifest.ts                         # Web App Manifest
│   └── page.tsx                            # Dashboard overview
├── components/
│   ├── construction/construction-manager.tsx
│   ├── dashboard/
│   │   ├── app-shell.tsx                   # Fixed desktop sidebar, sticky header & mobile bottom nav
│   │   ├── nav-config.ts                   # Shared navigation items
│   │   └── overview-table.tsx              # Client DataTable wrapper for Overview
│   ├── manufacturing/manufacturing-manager.tsx
│   ├── profiles/profiles-manager.tsx
│   ├── settings/brick-costs-manager.tsx
│   ├── transport/transport-manager.tsx
│   ├── ui/                                 # shadcn/ui (Base UI), data-table.tsx, confirm-delete-dialog.tsx, skeleton-presets.tsx
│   ├── brand-logo.tsx                      # Light/dark adaptive ATL Desk logo
│   ├── pwa-register.tsx                    # Production SW registration & dev cache cleanup
│   ├── theme-provider.tsx                  # Light/dark theme provider + D hotkey
│   └── theme-toggle.tsx                    # Header theme toggle with View Transitions
├── db/
│   ├── index.ts                            # Lazy Turso HTTP Drizzle client
│   └── schema.ts                           # Auth, 3-business, settings & export_archives tables
├── docs/
│   ├── ARCHITECTURE.md                     # Database, APIs, RBAC, caching, thermal print & B2 docs
│   └── COMPONENTS.md                       # Base UI, DataTable, transitions, badges & skeletons
├── hooks/
│   └── use-mobile.ts                       # SSR-safe viewport breakpoint hook (useSyncExternalStore)
├── lib/
│   ├── db/
│   │   ├── cache.ts                        # Per-Worker-isolate TTL cache & prefix invalidation
│   │   ├── pagination.ts                   # Bounded SQL pagination helper
│   │   └── retention.ts                    # Archive-to-B2 & purge helper
│   ├── exports/
│   │   ├── csv.ts                          # RFC-4180 CSV generator
│   │   ├── pdf.ts                          # Project PDF generator (pdf-lib)
│   │   ├── thermal-print.ts                # Mate Bluetooth Print formatter & Android share/intent
│   │   └── xlsx.ts                         # Excel .xlsx generator with SUM formulas
│   ├── settings/brick-costs.ts             # Shared types & validation for rate settings
│   ├── storage/b2.ts                       # Backblaze B2 S3 upload/sign/delete client
│   ├── auth-client.ts                      # Better Auth React client
│   ├── auth.ts                             # Better Auth server instance
│   ├── profiles.ts                         # Profile types & validation
│   ├── rbac.ts                             # 12-role RBAC matrix & permission helpers
│   └── utils.ts                            # cn() class-merging utility
├── public/
│   ├── icons/                              # PWA icons (atlicon192x192.png, atlicon-512x512.png)
│   ├── logos/                              # Light, dark & mark brand logos
│   └── sw.js                               # Service worker (app shell + offline fallback)
├── .env.example                            # Environment variable template
├── drizzle.config.ts                       # Drizzle Kit configuration (Turso dialect)
├── next.config.ts                          # OpenNext dev init, Pinggy origins & /sw.js headers
├── open-next.config.ts                     # OpenNext Cloudflare adapter config
└── wrangler.jsonc                          # Cloudflare Workers deployment config
```

## Implemented Modules

- **Overview (`/`):** Foundation KPI summary cards and `DataTable` module status overview.
- **Manufacturing (`/manufacturing`):**
  - **Brick Manufacturing Tokens:** Selectable `Day`/`Night` shift, brick type rate auto-fill with `PencilIcon` rate-unlock confirmation, cement bags used, and searchable 5-per-page `Select Labours` checkbox pop-up.
  - **Bricks Delivery:** Active-only searchable 5-per-page `Select Active Project` pop-up, project brick-requirement syncing, `None` option for Vehicle & Driver, **Duplicate** row action with confirmation, and auto-logged driver load (`1 token = 1 load`) on Transport.
  - **Day-Wage Labour Works:** Single-token submission for multiple selected labours, active `Project` picker, and fixed 1-day-per-token calculation.
  - **Dynamic Statistics & Exports:** Default-hidden section-specific stats (`Show/Hide Statistics`) with brick-type wrap/unwrap (manufactured bricks & cement used), driver-wise loads, and `Role × workers` shifts, reactive to table filters (Category, Date, Labour) and ticked checkboxes, plus CSV/XLSX exports with dynamic summary breakdowns (thermal prints excluded).
- **Construction (`/construction`):**
  - **Projects:** `Project Name`, `Owner Name`, `Owner Number`, `Address`, `GMAP Location`, `Round Trip (km)`, `Status` (`Active`/`Completed`), **Site Commission / Day**, deduplicated **Brick Requirements** (Manufacturing brick types), and **Project PDF** export.
  - **Mason Bricklaying Tokens:** Submission & **Approve / Reject** workflow (`pending` → `approved` / `rejected`).
- **Transport (`/transport`):** Manages `granite_factories`, `vehicles` (with `Average Mileage (km/L)`), and `transport_loads` for load-count **Granite Slurry Haulage**, auto-logged **Own-Project Brick Deliveries**, and **Raw Material Loads** (tons & bags) with settlement tracking.
- **Profiles & Access (`/profiles`):** User profile management, 12-role RBAC assignment, role filter, **Roles & Access Matrix (12)**, and combined **UploadThing** (Super Admin-only custom upload/edit) + **DiceBear** profile avatars.
- **Login Portal (`/login`):** Better Auth email/password Sign-In portal (`app/login/page.tsx`) with live session & Sign Out integration in the sidebar footer.
- **Settings (`/settings`):** Configures **Labour Manufacturing (Per Brick)**, **Labour Day-Wage (Per Day)**, **Labour Delivery (Per Brick)**, and **Transport Driver Load Rates (Per Load)** (with selectable active vehicles).

## Getting Started

### 1. Install Dependencies

```bash
bun install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` (or `.env.local`) and fill in your credentials:

```bash
cp .env.example .env
```

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public app URL (e.g. `http://localhost:3000`) |
| `TURSO_DATABASE_URL` | Turso libSQL URL (`libsql://...`) |
| `TURSO_AUTH_TOKEN` | Turso database auth token |
| `BETTER_AUTH_SECRET` | Random 32-byte secret (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | Better Auth base URL |
| `B2_ENDPOINT` | Backblaze B2 S3 endpoint (e.g. `https://s3.us-west-004.backblazeb2.com`) |
| `B2_REGION` | B2 region matching the endpoint |
| `B2_BUCKET` | Target Backblaze B2 bucket name |
| `B2_KEY_ID` | B2 application key ID |
| `B2_APPLICATION_KEY` | B2 application key secret |
| `UPLOADTHING_TOKEN` | UploadThing API token for Super Admin profile avatar uploads |

### 3. Database Setup

For a fresh Turso database:

```bash
bun --env-file=.env run db:push
```

> [!WARNING]
> If your Turso database already contains existing tables from earlier schemas, **do not** run `drizzle-kit push` blindly—it may propose dropping or renaming existing tables. Generate SQL migrations (`bun --env-file=.env run db:generate`) or apply additive `CREATE TABLE IF NOT EXISTS` statements instead.

### 4. Run Local Development & Pinggy Tunnel

```bash
bun dev
```

Open `http://localhost:3000`. `next.config.ts` (`allowedDevOrigins`) and `lib/auth.ts` (`trustedOrigins`) allow Pinggy tunnel domains (`*.pinggy.link`, `*.free.pinggy.link`, `*.free.pinggy.net`, `*.run.pinggy-free.link`, `*.pinggy.io`, `*.pinggy.online`) for mobile PWA & Bluetooth thermal printer testing.

## Available Scripts

| Command | Purpose |
| --- | --- |
| `bun dev` | Start Next.js development server |
| `bun run build` | Build production Next.js app |
| `bun run lint` | Run ESLint |
| `bun run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `bun run format` | Format codebase with Prettier |
| `bun run db:generate` | Generate Drizzle SQL migrations |
| `bun run db:migrate` | Apply Drizzle migrations to Turso |
| `bun run db:push` | Push schema directly to Turso (fresh DBs only) |
| `bun run db:studio` | Open Drizzle Studio |
| `bun run preview` | Build and preview locally on Cloudflare Workers (`workerd`) |
| `bun run deploy` | Build and deploy to Cloudflare Workers |
| `bun run cf-typegen` | Generate `cloudflare-env.d.ts` from `wrangler.jsonc` |

## Deploying to Cloudflare Workers

```bash
bunx wrangler login
bunx wrangler secret put TURSO_DATABASE_URL
bunx wrangler secret put TURSO_AUTH_TOKEN
bunx wrangler secret put BETTER_AUTH_SECRET
bunx wrangler secret put BETTER_AUTH_URL
bunx wrangler secret put B2_ENDPOINT
bunx wrangler secret put B2_BUCKET
bunx wrangler secret put B2_KEY_ID
bunx wrangler secret put B2_APPLICATION_KEY
bun run deploy
```

## Further Documentation

- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Database schema, indexes, API contracts, RBAC, caching, thermal printing, PWA, and Backblaze B2 workflow.
- [docs/COMPONENTS.md](./docs/COMPONENTS.md) — Base UI (`base-mira`) patterns, `DataTable`, transitions, semantic status badges, and skeleton presets.
