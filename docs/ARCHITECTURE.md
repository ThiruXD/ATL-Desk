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

- **Auth tables (`user`, `session`, `account`, `verification`):** Managed by Better Auth's Drizzle SQLite adapter. `user` includes `role`, `phone`, `linked_entity_id`, `is_active` (indexed on `role` and `is_active`).
- **Settings tables:**
  - `brick_manufacturing_costs`: Unique `brick_type`, `cost_per_brick`, `is_active`, `updated_by_id`
  - `brick_delivery_costs`: Unique `brick_type`, `cost_per_brick`, `is_active`, `updated_by_id`
  - `labour_day_wages`: Unique `labour_role`, `cost_per_day`, `is_active`, `updated_by_id`
  - `transport_driver_rates`: Unique `vehicle_type`, `cost_per_load`, `is_active`
- **Manufacturing Business:**
  - `manufacturing_tokens`: `work_date`, `shift`, `brick_type`, `quantity`, `rate_per_brick`, `total_amount`, `cement_bags_used`, `labours`, `notes` (indexed on `work_date`, `brick_type`)
  - `manufacturing_deliveries`: `delivery_date`, `destination`, `brick_type`, `quantity`, `rate_per_brick`, `total_amount`, `labours`, `notes` (indexed on `delivery_date`, `brick_type`)
  - `manufacturing_labour_works`: `work_date`, `worker_name`, `labour_role`, `days_worked`, `rate_per_day`, `total_amount`, `notes` (indexed on `work_date`, `labour_role`)
- **Construction Business:**
  - `construction_projects`: `name`, `owner_name`, `owner_number`, `address`, `gmap_location`, `round_trip_km`, `status`, `labour_wage_per_day` (Site Commission / Day)
  - `project_brick_requirements`: `project_id` FK, `brick_type`, `total_required_bricks`, `brick_cost`
  - `mason_bricklaying_tokens`: `project_id` FK, `work_date`, `mason_name`, `floor_section`, `brick_type`, `quantity`, `rate_per_brick`, `total_amount`, `approval_status` (`pending`/`approved`/`rejected`)
- **Transport Business:**
  - `granite_factories`, `drivers`, `vehicles` (`assigned_driver_id` FK)
  - `transport_loads`: `load_date`, `load_type` (`slurry_haulage`/`project_brick_delivery`/`raw_material`), `granite_factory_id` FK, `project_id` FK, `driver_id` FK, `vehicle_id` FK, `load_count`, `driver_rate_per_load`, `driver_total_payout`, `brick_type`, `brick_quantity`, `material_name`, `quantity_tons`, `quantity_bags`, `settlement_status` (`pending`/`settled`)
- **`export_archives`:** Records every CSV/XLSX/PDF backup uploaded to Backblaze B2 (`b2_key`, `row_count`, `rows_cleared`) before raw rows are purged.

## 3. API Routes

Every `GET` endpoint uses explicit column projections, `parsePagination()`, and per-isolate TTL caching (`getCached`); every `POST`/`PATCH`/`DELETE` calls `invalidateCache()`.

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/auth/[...all]` | `GET`, `POST` | Better Auth authentication & session management |
| `/api/settings/brick-costs` | `GET`, `POST`, `PATCH`, `DELETE` | Manufacturing, day-wage, delivery & transport driver load rates |
| `/api/profiles` | `GET`, `POST`, `PATCH`, `DELETE` | User profiles & 12-role RBAC (`?compact=1` returns `{ id, name, role }` for active users) |
| `/api/manufacturing` | `GET`, `POST`, `PATCH`, `DELETE` | Manufacturing tokens, deliveries & day-wage labour works |
| `/api/construction` | `GET`, `POST`, `PATCH`, `DELETE` | Projects + brick requirements & mason tokens (including `token_approval`) |
| `/api/transport` | `GET`, `POST`, `PATCH`, `DELETE` | Granite factories, drivers, vehicles & transport loads (including `settlementStatus`) |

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

## 5. Thermal Printing (`lib/exports/thermal-print.ts`)

- **Mate Technologies Bluetooth Print (`mate.bluetoothprint`):** `generateThermalPrintString()` & `generateThermalPrintBatch()` format `ThermalPrintData` using `<BAF>` tags (`<112>ATL ENTERPRISES`, `ATL Desk CRM/ERP`, `[ TOKEN_TYPE ]`, `Date: 19 Dec 2026`, `en-IN` details, optional `BRICK QUANTITY`, `Thank you for your work!`, `Printed: 19/12/2026`) with **no QR codes**.
- **Android Integration:** `shareToBluetoothPrint()` uses `navigator.share({ text })` or the `mate.bluetoothprint` Android Intent, with a desktop preview + copy fallback.
- **Browser Print:** `printRecordsSlip()` renders a compact 58mm/80mm-friendly printable slip.

## 6. PWA & Service Worker (`public/sw.js` & `components/pwa-register.tsx`)

- **Production-only registration:** `PwaRegister` only registers `/sw.js` in `production`. In `development`, it unregisters any existing service workers and deletes `atl-desk-*` caches so Next.js HMR and SSR never go out of sync.
- **Pre-cached shell (`atl-desk-shell-v3`):** `/`, `/offline`, `/manifest.webmanifest`, `/icons/atlicon192x192.png`, `/icons/atlicon-512x512.png`.
- **Caching:** `/_next/static/`, `/icons/`, and `/logos/` use stale-while-revalidate; `/api/*` is always network-only.

## 7. Turso Free-Tier Efficiency, Caching & Backblaze B2 Retention

- **Explicit Column Projections & Bounded Pagination (`lib/db/pagination.ts`):** List endpoints use `parsePagination()` (`DEFAULT_PAGE_SIZE = 10`, `MAX_PAGE_SIZE = 100`) and select only needed columns.
- **In-Isolate TTL Cache (`lib/db/cache.ts`):** `getCached(key, ttlMs, loader)` caches low-churn reads (`5 min` for Settings, `1 min` for Profiles & verticals) and `invalidateCache(prefix)` evicts keys on mutations.
- **Browser HTTP Caching:** `GET` routes return `Cache-Control: private, max-age=..., stale-while-revalidate=...`.
- **Archive-Before-Purge (`lib/db/retention.ts`):** `archiveAndPurgeFieldEntries()` exports older operational rows to Backblaze B2 as CSV, logs `b2_key` in `export_archives`, and purges raw rows from Turso.


## Export Summary Engine (`lib/exports/summary.ts`)

All table and report exports include overall totals (money, bricks, loads, total records/tokens) and category/type-wise breakdowns:

- **CSV & Excel Exports (`components/ui/data-table.tsx` + `lib/exports/csv.ts`, `lib/exports/xlsx.ts`):** Uses `getExportSummaryRows()` when provided (for section-specific dynamic statistics) or `buildExportSummary()` / `buildSummaryAoa()` as fallback; appends an overall & category/type-wise summary to CSV and adds a `TOTAL` formula row plus `Summary` sheet to XLSX workbooks.
- **PDF & Thermal Prints (`lib/exports/pdf.ts`, `lib/exports/thermal-print.ts`):**
  - `generateProjectPdf()` includes `Total Qty`, `Grand Total`, and a `Category-wise Breakdown`.
  - Thermal prints (`printRecordsSlip()` and Bluetooth thermal tokens) print individual slips without summary totals.

## Turso Free-Tier & Page-Row Query Efficiency

- **Default Page Size (`lib/db/pagination.ts`):** `DEFAULT_PAGE_SIZE = 10` (matching `DataTable`'s 10-row default), with `onPageSizeChange` fetching 25/50/100 rows on demand.
- **Compact Lookup Endpoints:**
  - `GET /api/construction?compact=1&status=active`: Returns only active project names and brick requirements without reading `mason_bricklaying_tokens`.
  - `GET /api/transport?compact=1`: Returns only `drivers` and `vehicles` without reading `granite_factories` or `transport_loads`.
  - `GET /api/manufacturing?kind=token|delivery|labour_work`: Queries only the requested manufacturing table when changing page size.

## Cross-Module Workflows

- **Brick Delivery → Transport Load Sync (`app/api/manufacturing/route.ts`):** Logging a Brick Delivery with a driver/vehicle (not `None`) automatically creates 1 `project_brick_delivery` load in `transport_loads` using `transport_driver_rates`.
- **Day-Wage Labour Work (`app/api/manufacturing/route.ts`):** Logs a single token row per submission (`workerName` comma-separated, `daysWorked = 1`, `totalAmount = workers * ratePerDay`) linked to an active construction `project`.


## Authentication, Avatars & Display Formatting

- **Login Portal (`app/login/page.tsx`, `components/auth/login-form.tsx`):** Sign-In only Better Auth portal (`signIn.email`) for operator accounts created by admins; `AppShell` reads `useSession()` to display the user's name, role, avatar, and Sign Out action.
- **Profile Avatars (`lib/avatar.ts`, `app/api/uploadthing/core.ts`, `app/api/profiles/route.ts`):**
  - `resolveProfileAvatar()` returns the stored `user.image` URL (UploadThing or DiceBear) and falls back to deterministic DiceBear SVG URLs (`initials`, `thumbs`, `avataaars`, `bottts-neutral`).
  - UploadThing (`profileAvatar` endpoint) and `/api/profiles` enforce `session.user.role === "admin"` before allowing custom avatar uploads or edits.
- **Formatting Conventions (`lib/utils.ts`, `lib/exports/summary.ts`):**
  - All UI tables, View Details dialogs, and Project PDF reports display dates in `DD/MM/YYYY` via `formatDisplayDate()` (thermal print slips retain `19 Dec 2026` / `19/12/2026`).
  - All UI money values and CSV/XLSX summary totals use the `₹` rupee symbol with `en-IN` number grouping.
