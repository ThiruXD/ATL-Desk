# ATL Desk — Architecture & Implementation Notes

## 1. Cloudflare Workers Compatibility

ATL Desk targets Cloudflare Workers via `@opennextjs/cloudflare`:

- **Turso HTTP Client:** `db/index.ts` imports `@libsql/client/web` rather than the native Node `@libsql/client` package, ensuring all database queries execute over `fetch` in `workerd`.
- **Lazy Initialization:** Both `getDb()` (`db/index.ts`) and `getAuth()` (`lib/auth.ts`) initialize lazily at request time so `next build` does not fail when runtime secrets are absent during static build steps.
- **Dev Init Guard:** `next.config.ts` calls `initOpenNextCloudflareForDev()` only when `process.env.NODE_ENV === "development"` so production builds do not spin up Miniflare.
- **S3 Client (`aws4fetch`):** `lib/storage/b2.ts` uses `aws4fetch` instead of heavy Node-oriented SDKs to sign Backblaze B2 S3 requests using Web Crypto APIs.
- **PDF Generation (`pdf-lib`):** `lib/exports/pdf.ts` uses pure-JS `pdf-lib` with standard PDF fonts so reports generate cleanly inside Workers without headless browsers or native canvas binaries.

## 2. Database Schema & Indexing (`db/schema.ts`)

All tables live in a single Turso libSQL database with explicit indexes on filter, date, and foreign-key columns:

- **Auth tables (`user`, `session`, `account`, `verification`):** Managed by Better Auth's Drizzle SQLite adapter. `user.role` is indexed (`user_role_idx`).
- **`projects`:** Indexed on `status` (`projects_status_idx`), `manager_id` (`projects_manager_id_idx`), and `created_at` (`projects_created_at_idx`).
- **`field_entries`:** Indexed on `project_id`, `user_id`, `entry_date`, and `category` for fast filtered queries and export generation.
- **`export_archives`:** Records every CSV/XLSX/PDF backup uploaded to Backblaze B2 (`b2_key`, `row_count`, `rows_cleared`) before raw `field_entries` rows are purged.
- **Settings — Labour Cost Tables:**
  - `brick_manufacturing_costs`: Unique `brick_type`, `cost_per_brick`, `is_active`, `updated_by_id`, `created_at`, `updated_at` (indexed on `is_active`, `updated_at`, `updated_by_id`).
  - `brick_delivery_costs`: Unique `brick_type`, `cost_per_brick`, `is_active`, `updated_by_id`, `created_at`, `updated_at` (indexed on `is_active`, `updated_at`, `updated_by_id`).
  - `labour_day_wages`: Unique `labour_role`, `cost_per_day`, `is_active`, `updated_by_id`, `created_at`, `updated_at` (indexed on `is_active`, `updated_at`, `updated_by_id`).

## 3. Settings API (`/api/settings/brick-costs`)

Shared validation and types live in `lib/settings/brick-costs.ts`, and route handlers live in `app/api/settings/brick-costs/route.ts`.

| Method | Purpose | Notes |
| --- | --- | --- |
| `GET` | Fetch all `manufacturing`, `delivery`, and `dayWages` rows | Returns `503` with `setupRequired: true` if `TURSO_DATABASE_URL` is missing or tables are not created yet |
| `POST` | Create a new rate for `category: "manufacturing" \| "delivery" \| "day_wage"` | Returns `201` on success, `400` on validation error, `409` on duplicate name |
| `PATCH` | Update an existing rate by `id` and `category` | Returns `200` on success, `404` if missing, `409` on duplicate name |
| `DELETE` | Delete an entry by `?id=<id>&category=<category>` | Returns `200` with `{ deleted: true, id }` |

## 4. RBAC Roles & Permissions (`lib/rbac.ts`) — 12 Roles

| Role | Scope |
| --- | --- |
| `admin` | Super admin: full P&L overview, all 4 verticals, B2 exports, month-close/settlement, user management |
| `manufacture_admin` | Full control of Manufacturing business: daily brick tokens, brick deliveries, day-wage labours, `.csv`/`.xlsx` exports & month-close |
| `construction_admin` | Full control of Construction business: projects, bricklaying token approvals, project close & final PDF/CSV export |
| `transport_admin` | Full control of Transport business: granite factories, drivers, vehicles, slurry haulage, own-project brick deliveries, raw material loads & settlements |
| `dealers_affiliates_admin` | Full control of Dealers & Affiliates: orders, referrals, pricing, dispatch status & commission payouts |
| `labour_manager` | Manufacturing tokens, labour attendance, shift/token mapping & day-wage tracking |
| `labour` | Own attendance, assigned day-wage works & payout/advance ledger |
| `mason` | Construction projects & bricklaying floor tokens (submitted for approval) |
| `driver` | Own daily transport loads (granite slurry, brick deliveries, raw materials) & settlement status |
| `dealer` | Brick orders, dispatch status, quotes & billing/payment ledger |
| `affiliate` | Referred projects & commission ledger |
| `granite_factory` | B2B client portal (Transport): slurry loads from their factory, drivers & settlement balance |

Use `hasPermission(role, permission)` for UI gating, `assertPermission(role, permission)` in Server Actions / Route Handlers, and `GET/POST/PATCH/DELETE /api/profiles` (`app/api/profiles/route.ts`) for managing user profiles.

## 5. PWA & Service Worker (`public/sw.js` & `components/pwa-register.tsx`)

- **Production-only registration:** `PwaRegister` only registers `/sw.js` in `production`. In `development`, it unregisters any existing service workers and deletes `atl-desk-*` caches so Next.js HMR and SSR never go out of sync.
- **Pre-cached shell (`atl-desk-shell-v2`):** `/`, `/offline`, `/manifest.webmanifest`, `/icons/atlicon192x192.png`, `/icons/atlicon-512x512.png`.
- **Navigation requests:** Network-first with fallback to cached route or `/offline`.
- **Static assets (`/_next/static/`, `/icons/`):** Stale-while-revalidate for fast repeat loads.
- **API & Auth (`/api/*`):** Always bypassed by the service worker so authenticated responses and mutations are never cached stale.
- **Update delivery:** `next.config.ts` serves `/sw.js` with `Cache-Control: no-cache, no-store, must-revalidate`.

## 6. Exports & Backblaze B2 Backup Flow

1. Query filtered `field_entries` for a project.
2. Generate the artifact in the requested format:
   - **CSV:** `generateCsv(headers, rows)`
   - **XLSX:** `generateProjectWorkbook({ sheetName, items })` (includes Excel `=SUM(...)` formulas for Quantity and Total Amount)
   - **PDF:** `generateProjectPdf({ projectCode, projectName, clientName, items })`
3. Upload to Backblaze B2 with `uploadToB2({ key, body, contentType })`.
4. Insert a record into `export_archives` with the `b2_key` and `row_count`.
5. Optionally purge archived raw rows (restricted to `archives:purge` permission) and serve downloads via `getB2SignedDownloadUrl({ key })`.

## 7. Turso Free-Tier Efficiency & Retention Policy

To keep row reads, row writes, and storage well within Turso's free tier indefinitely:

- **Explicit Column Projections:** API routes select only required columns (`db.select({ ... })`) instead of `SELECT *`.
- **Bounded Pagination (`lib/db/pagination.ts`):** List endpoints use `parsePagination()` (`DEFAULT_PAGE_SIZE = 50`, `MAX_PAGE_SIZE = 100`) and push filters (such as `role`) down to SQL `WHERE` clauses using indexed columns.
- **In-Isolate TTL Cache (`lib/db/cache.ts`):** `getCached(key, ttlMs, loader)` caches low-churn reads in memory per Cloudflare Worker isolate (`5 min` for Settings, `1 min` for Profiles), and `invalidateCache(prefix)` clears matching keys immediately on `POST`, `PATCH`, and `DELETE`.
- **Browser HTTP Caching:** Read endpoints return `Cache-Control` (`private, max-age=60, stale-while-revalidate=120` for Settings; `private, max-age=15, stale-while-revalidate=30` for Profiles), and client fetches respect these headers instead of forcing `no-store`.
- **PWA Asset Caching (`public/sw.js`):** `/_next/static/`, `/icons/`, and `/logos/` use stale-while-revalidate while `/api/*` remains network-only.
- **Archive-Before-Purge (`lib/db/retention.ts`):** `archiveAndPurgeFieldEntries()` exports older operational rows to Backblaze B2 as CSV, logs the `b2_key` in `export_archives`, and purges raw rows from Turso so database size stays compact forever.
