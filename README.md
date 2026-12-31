# ATL Desk

**ATL Desk** is an offline-ready ERP & Field Operations dashboard built with Next.js 16, `shadcn/ui` (`base-mira` / Base UI), Turso (libSQL), Drizzle ORM, Better Auth, Backblaze B2, and Cloudflare Workers via OpenNext.

## Tech Stack

- **Runtime & Package Manager:** Bun (`bun`, `bunx --bun`)
- **Framework:** Next.js 16 (App Router, React 19, TypeScript)
- **UI:** `shadcn/ui` (`base-mira` + `@base-ui/react`) with Tailwind CSS v4
  - Desktop: Collapsible left sidebar (`components/dashboard/app-shell.tsx`)
  - Mobile: Fixed bottom navigation bar for field users
  - Theme: Light/dark toggle with View Transitions API (`components/theme-toggle.tsx`, hotkey `D`)
- **PWA:** Web App Manifest (`app/manifest.ts`) + Service Worker (`public/sw.js`) + Offline page (`app/offline/page.tsx`)
- **Database & ORM:** Turso (`@libsql/client/web`) + Drizzle ORM (`db/index.ts`, `db/schema.ts`)
- **Auth & RBAC:** Better Auth (`lib/auth.ts`, `lib/auth-client.ts`, `lib/rbac.ts`) using Drizzle SQLite adapter
- **Backups / Files:** Backblaze B2 via S3-compatible API (`aws4fetch` in `lib/storage/b2.ts`)
- **Exports:** CSV (`lib/exports/csv.ts`), Excel `.xlsx` with `SUM` formulas (`lib/exports/xlsx.ts`), and Project PDF reports (`lib/exports/pdf.ts`)
- **Hosting:** Cloudflare Workers via `@opennextjs/cloudflare` (`open-next.config.ts`, `wrangler.jsonc`)

## Directory Structure

```text
atl-desk/
├── app/
│   ├── api/
│   │   ├── auth/[...all]/route.ts          # Better Auth catch-all handler
│   │   └── settings/brick-costs/route.ts   # Labour manufacturing, day-wage & delivery rates API
│   ├── offline/page.tsx                    # PWA offline fallback route
│   ├── settings/
│   │   ├── loading.tsx                     # Settings route skeleton
│   │   └── page.tsx                        # Settings page
│   ├── globals.css                         # Theme tokens, semantic status colors, view transitions
│   ├── layout.tsx                          # Root layout, TooltipProvider, PwaRegister
│   ├── loading.tsx                         # Dashboard route skeleton
│   ├── manifest.ts                         # Web App Manifest
│   └── page.tsx                            # Dashboard overview
├── components/
│   ├── dashboard/
│   │   ├── app-shell.tsx                   # Collapsible desktop sidebar + mobile bottom nav
│   │   └── nav-config.ts                   # Shared navigation items
│   ├── settings/
│   │   └── brick-costs-manager.tsx         # Labour manufacturing, day-wage & delivery cost UI
│   ├── ui/                                 # shadcn/ui (Base UI) components & skeleton-presets.tsx
│   ├── brand-logo.tsx                      # Light/dark adaptive ATL Desk logo
│   ├── pwa-register.tsx                    # Production SW registration & dev cache cleanup
│   ├── theme-provider.tsx                  # Light/dark theme provider + D hotkey
│   └── theme-toggle.tsx                    # Header theme toggle with View Transitions
├── db/
│   ├── index.ts                            # Lazy Turso HTTP Drizzle client
│   └── schema.ts                           # Auth, projects, field_entries, archives & labour cost tables
├── docs/
│   ├── ARCHITECTURE.md                     # Database, API, PWA, RBAC & B2 architecture
│   └── COMPONENTS.md                       # Base UI, transitions, semantic badges & skeletons
├── hooks/
│   └── use-mobile.ts                       # SSR-safe viewport breakpoint hook (useSyncExternalStore)
├── lib/
│   ├── exports/
│   │   ├── csv.ts                          # RFC-4180 CSV generator
│   │   ├── pdf.ts                          # Project PDF generator (pdf-lib)
│   │   └── xlsx.ts                         # Excel .xlsx generator with SUM formulas
│   ├── settings/
│   │   └── brick-costs.ts                  # Shared types & validation for labour cost settings
│   ├── storage/
│   │   └── b2.ts                           # Backblaze B2 S3 upload/sign/delete client
│   ├── auth-client.ts                      # Better Auth React client
│   ├── auth.ts                             # Better Auth server instance
│   ├── rbac.ts                             # Role & permission helpers
│   └── utils.ts                            # cn() class-merging utility
├── public/
│   ├── icons/                              # PWA icons (atlicon192x192.png, atlicon-512x512.png)
│   ├── logos/                              # Light, dark & mark brand logos
│   └── sw.js                               # Service worker (app shell + offline fallback)
├── .env.example                            # Environment variable template
├── drizzle.config.ts                       # Drizzle Kit configuration (Turso dialect)
├── next.config.ts                          # OpenNext dev init & /sw.js headers
├── open-next.config.ts                     # OpenNext Cloudflare adapter config
└── wrangler.jsonc                          # Cloudflare Workers deployment config
```

## Implemented Modules

- **Overview (`/`):** Foundation KPI summary cards and module status table.
- **Manufacturing (`/manufacturing`):** Daily brick manufacturing tokens, brick deliveries, day-wage labour works, and CSV/XLSX exports.
- **Construction (`/construction`):** Projects management (owner info, address, GMAP link, status, multi-brick requirements, project-specific labour wage/day & bricklaying rates), mason bricklaying tokens with approval workflow (`pending` → `approved` / `rejected`), and Project PDF exports.
- **Transport (`/transport`):** `granite_factories`, `drivers`, `vehicles`, and `transport_loads` covering load-count granite slurry haulage (configurable driver rate/load in Settings), own-project brick deliveries, and raw material loads (tons & bags) with settlement tracking.
- **Profiles & Access (`/profiles`):** User profile management, 12-role RBAC assignment (`admin`, `manufacture_admin`, `construction_admin`, `transport_admin`, `dealers_affiliates_admin`, `labour_manager`, `labour`, `mason`, `driver`, `dealer`, `affiliate`, `granite_factory`), role filter, and Roles & Access Matrix.
- **Settings (`/settings`):** Configures labour & transport rates persisted in Turso (`Labour Manufacturing`, `Labour Day-Wage`, `Labour Delivery`, and `Transport Driver Load Rates`).
- **Offline Fallback (`/offline`):** PWA offline screen when network is unavailable.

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

### 3. Database Setup

For a fresh Turso database:

```bash
bun --env-file=.env run db:push
```

> [!WARNING]
> If your Turso database already contains existing tables from earlier schemas, **do not** run `drizzle-kit push` blindly—it may propose dropping or renaming existing tables. Generate SQL migrations (`bun --env-file=.env run db:generate`) or apply additive `CREATE TABLE IF NOT EXISTS` statements instead.

### 4. Run Local Development

```bash
bun dev
```

Open `http://localhost:3000`.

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

## Adding UI Components

Use `bunx --bun shadcn@latest` so components match the `base-mira` Base UI setup:

```bash
bunx --bun shadcn@latest add <component-name>
```

## Deploying to Cloudflare Workers

1. Authenticate Wrangler:
   ```bash
   bunx wrangler login
   ```
2. Set production secrets in Cloudflare:
   ```bash
   bunx wrangler secret put TURSO_DATABASE_URL
   bunx wrangler secret put TURSO_AUTH_TOKEN
   bunx wrangler secret put BETTER_AUTH_SECRET
   bunx wrangler secret put BETTER_AUTH_URL
   bunx wrangler secret put B2_ENDPOINT
   bunx wrangler secret put B2_BUCKET
   bunx wrangler secret put B2_KEY_ID
   bunx wrangler secret put B2_APPLICATION_KEY
   ```
3. Build and deploy:
   ```bash
   bun run deploy
   ```

## Further Documentation

- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Database schema, indexes, API contracts, RBAC, PWA caching, and Backblaze B2 export workflow.
- [docs/COMPONENTS.md](./docs/COMPONENTS.md) — Base UI (`base-mira`) patterns, transitions, semantic status badges, and skeleton presets.
