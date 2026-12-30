# ATL Desk — Architecture & Implementation Notes

## 1. Cloudflare Workers Compatibility

ATL Desk targets Cloudflare Workers via `@opennextjs/cloudflare`:

- **Turso HTTP Client:** `db/index.ts` imports `@libsql/client/web` rather than the native Node `@libsql/client` package, ensuring all database queries execute over `fetch` in `workerd`.
- **Lazy Initialization:** Both `getDb()` (`db/index.ts`) and `getAuth()` (`lib/auth.ts`) initialize lazily at request time so `next build` does not fail when runtime secrets are absent during static build steps.
- **S3 Client (`aws4fetch`):** `lib/storage/b2.ts` uses `aws4fetch` instead of heavy Node-oriented SDKs to sign Backblaze B2 S3 requests using Web Crypto APIs.
- **PDF Generation (`pdf-lib`):** `lib/exports/pdf.ts` uses pure-JS `pdf-lib` with standard PDF fonts so reports generate cleanly inside Workers without headless browsers or native canvas binaries.

## 2. Database Schema & Indexing (`db/schema.ts`)

All tables live in a single Turso libSQL database with explicit indexes on filter, date, and foreign-key columns:

- **Auth tables (`user`, `session`, `account`, `verification`):** Managed by Better Auth's Drizzle SQLite adapter. `user.role` is indexed (`user_role_idx`).
- **`projects`:** Indexed on `status` (`projects_status_idx`), `manager_id` (`projects_manager_id_idx`), and `created_at` (`projects_created_at_idx`).
- **`field_entries`:** Indexed on `project_id`, `user_id`, `entry_date`, and `category` for fast filtered queries and export generation.
- **`export_archives`:** Records every CSV/XLSX/PDF backup uploaded to Backblaze B2 (`b2_key`, `row_count`, `rows_cleared`) before raw `field_entries` rows are purged.

## 3. RBAC Roles & Permissions (`lib/rbac.ts`)

| Role | Permissions |
| --- | --- |
| `admin` | Full access (`projects:*`, `entries:*`, `exports:run`, `archives:purge`, `users:manage`) |
| `manager` | Read/write projects and entries, run exports (`exports:run`) |
| `field_user` | Read projects, read/write field entries |

Use `hasPermission(role, permission)` for UI gating and `assertPermission(role, permission)` in Server Actions / Route Handlers.

## 4. PWA & Service Worker (`public/sw.js`)

- **Pre-cached shell:** `/`, `/offline`, `/manifest.webmanifest`, `/icons/icon.svg`.
- **Navigation requests:** Network-first with fallback to cached route or `/offline`.
- **Static assets (`/_next/static/`, `/icons/`):** Stale-while-revalidate for fast repeat loads.
- **API & Auth (`/api/*`):** Always bypassed by the service worker so authenticated responses and mutations are never cached stale.
- **Update delivery:** `next.config.ts` serves `/sw.js` with `Cache-Control: no-cache, no-store, must-revalidate`.

## 5. Exports & Backblaze B2 Backup Flow

1. Query filtered `field_entries` for a project.
2. Generate the artifact in the requested format:
   - **CSV:** `generateCsv(headers, rows)`
   - **XLSX:** `generateProjectWorkbook({ sheetName, items })` (includes Excel `=SUM(...)` formulas for Quantity and Total Amount)
   - **PDF:** `generateProjectPdf({ projectCode, projectName, clientName, items })`
3. Upload to Backblaze B2 with `uploadToB2({ key, body, contentType })`.
4. Insert a record into `export_archives` with the `b2_key` and `row_count`.
5. Optionally purge archived raw rows (restricted to `archives:purge` permission) and serve downloads via `getB2SignedDownloadUrl({ key })`.
