# ATL Desk

**ATL Desk** is an offline-ready ERP & Field Operations dashboard built with Next.js 16, `shadcn/ui` (`base-mira` / Base UI), Turso (libSQL), Drizzle ORM, Better Auth, Backblaze B2, and Cloudflare Workers via OpenNext.

## Tech Stack

- **Runtime & Package Manager:** Bun (`bun`, `bunx --bun`)
- **Framework:** Next.js 16 (App Router, React 19, TypeScript)
- **UI:** `shadcn/ui` (`base-mira` + `@base-ui/react`) with Tailwind CSS v4
  - Desktop: Collapsible left sidebar (`components/dashboard/app-shell.tsx`)
  - Mobile: Fixed bottom navigation bar for field users
- **PWA:** Web App Manifest (`app/manifest.ts`) + Service Worker (`public/sw.js`) + Offline page (`app/offline/page.tsx`)
- **Database & ORM:** Turso (`@libsql/client/web`) + Drizzle ORM (`db/index.ts`, `db/schema.ts`)
- **Auth & RBAC:** Better Auth (`lib/auth.ts`, `lib/auth-client.ts`, `lib/rbac.ts`) using Drizzle SQLite adapter
- **Storage & Backups:** Backblaze B2 via S3-compatible API (`aws4fetch` in `lib/storage/b2.ts`)
- **Exports:** CSV (`lib/exports/csv.ts`), Excel `.xlsx` with `SUM` formulas (`lib/exports/xlsx.ts`), and Project PDF reports (`lib/exports/pdf.ts`)
- **Hosting:** Cloudflare Workers via `@opennextjs/cloudflare` (`open-next.config.ts`, `wrangler.jsonc`)

## Project Structure

```text
atl-desk/
├── app/
│   ├── api/auth/[...all]/route.ts   # Better Auth catch-all handler
│   ├── offline/page.tsx             # PWA offline fallback route
│   ├── globals.css                  # Tailwind v4 & semantic theme tokens
│   ├── layout.tsx                   # Root layout, TooltipProvider, PwaRegister
│   ├── manifest.ts                  # Web App Manifest
│   └── page.tsx                     # Dashboard overview
├── components/
│   ├── dashboard/
│   │   ├── app-shell.tsx            # Collapsible desktop sidebar + mobile bottom nav
│   │   └── nav-config.ts            # Shared navigation items
│   ├── ui/                          # shadcn/ui (Base UI) components
│   ├── pwa-register.tsx             # Service worker registration
│   └── theme-provider.tsx           # Light/dark theme provider
├── db/
│   ├── index.ts                     # Lazy Turso HTTP Drizzle client
│   └── schema.ts                    # Auth, projects, field_entries, export_archives
├── docs/
│   └── ARCHITECTURE.md              # Detailed architecture & data-flow notes
├── lib/
│   ├── exports/
│   │   ├── csv.ts                   # RFC-4180 CSV generator
│   │   ├── pdf.ts                   # Project PDF generator (pdf-lib)
│   │   └── xlsx.ts                  # Excel .xlsx generator with SUM formulas
│   ├── storage/
│   │   └── b2.ts                    # Backblaze B2 S3 upload/sign/delete client
│   ├── auth-client.ts               # Better Auth React client
│   ├── auth.ts                      # Better Auth server instance
│   ├── rbac.ts                      # Role & permission helpers
│   └── utils.ts                     # cn() class-merging utility
├── public/
│   ├── icons/icon.svg               # App icon
│   └── sw.js                        # Service worker (app shell + offline fallback)
├── drizzle.config.ts                # Drizzle Kit configuration (Turso dialect)
├── next.config.ts                   # OpenNext dev init & /sw.js headers
├── open-next.config.ts              # OpenNext Cloudflare adapter config
└── wrangler.jsonc                   # Cloudflare Workers deployment config
```

## Getting Started

### 1. Install Dependencies

```bash
bun install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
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

### 3. Push Database Schema

```bash
bun run db:push
```

Optional Drizzle Studio inspection:

```bash
bun run db:studio
```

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
| `bun run db:push` | Push schema directly to Turso |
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

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for details on caching, RBAC permissions, database indexing, and the Backblaze B2 export-archive workflow, and [docs/COMPONENTS.md](./docs/COMPONENTS.md) for the Base UI (`base-mira`) component inventory, transitions, and skeleton presets.
