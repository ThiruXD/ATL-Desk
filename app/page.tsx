import {
  DatabaseIcon,
  FileSpreadsheetIcon,
  HardDriveUploadIcon,
  ShieldCheckIcon,
} from "lucide-react"

import { AppShell } from "@/components/dashboard/app-shell"
import { OverviewTable } from "@/components/dashboard/overview-table"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

const STACK_MODULES = [
  {
    module: "PWA App Shell",
    technology: "Web App Manifest + Service Worker",
    location: "app/manifest.ts, public/sw.js",
    status: "Configured",
  },
  {
    module: "Database & ORM",
    technology: "Turso (libSQL HTTP) + Drizzle ORM",
    location: "db/index.ts, db/schema.ts",
    status: "Configured",
  },
  {
    module: "Auth & RBAC",
    technology: "Better Auth + Role Permissions",
    location: "lib/auth.ts, lib/rbac.ts",
    status: "Configured",
  },
  {
    module: "Backups & Storage",
    technology: "Backblaze B2 (S3 via aws4fetch)",
    location: "lib/storage/b2.ts",
    status: "Configured",
  },
  {
    module: "Exports",
    technology: "CSV, XLSX (SUM formulas), Project PDF",
    location: "lib/exports/{csv,xlsx,pdf}.ts",
    status: "Configured",
  },
  {
    module: "Hosting",
    technology: "Cloudflare Workers (OpenNext)",
    location: "open-next.config.ts, wrangler.jsonc",
    status: "Configured",
  },
] as const

export default function DashboardPage() {
  return (
    <AppShell title="Overview">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="hover:ring-foreground/20">
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              <span>Database</span>
              <DatabaseIcon className="text-muted-foreground" />
            </CardDescription>
            <CardTitle>Turso + Drizzle</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Indexed SQLite schema with HTTP libSQL client for Workers.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              <span>Auth &amp; RBAC</span>
              <ShieldCheckIcon className="text-muted-foreground" />
            </CardDescription>
            <CardTitle>Better Auth</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Admin, Manager, and Field User roles backed by Turso.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              <span>Object Storage</span>
              <HardDriveUploadIcon className="text-muted-foreground" />
            </CardDescription>
            <CardTitle>Backblaze B2</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            S3-compatible export archiving before purging raw rows.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              <span>Reporting</span>
              <FileSpreadsheetIcon className="text-muted-foreground" />
            </CardDescription>
            <CardTitle>CSV / XLSX / PDF</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Formula-backed Excel totals and multi-page Project PDFs.
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Foundation Architecture</CardTitle>
          <CardDescription>
            Core modules scaffolded in ATL Desk and ready for domain features.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OverviewTable modules={STACK_MODULES} />
        </CardContent>
      </Card>
    </AppShell>
  )
}
