# ATL Desk — UI Components, DataTable, Transitions & Skeletons Guide

ATL Desk uses **`shadcn/ui`** configured with the **`base-mira`** style (`@base-ui/react`) and Tailwind CSS v4.

## Core Base UI & App Conventions

1. **Use `render` instead of `asChild`:**
   Base UI replaces Radix's `asChild` with `render` on triggers, links, and interactive primitives (`TooltipTrigger`, `DropdownMenuTrigger`, `PopoverTrigger`, `SidebarMenuButton`, `Button`).
2. **Non-button `render` targets on `Button`:**
   Pass `nativeButton={false}` when `<Button render={<Link href="/" />} />` renders an `<a>` / `<Link>`.
3. **Group items inside their group wrapper:**
   `DropdownMenuItem` → `DropdownMenuGroup`, `SelectItem` → `SelectGroup` (with `items` on `Select` root), `TabsTrigger` → `TabsList`.
4. **Form layout:**
   Use `FieldGroup` + `Field` + `FieldLabel` + `FieldDescription` (and `FieldSet` + `FieldLegend` for checkboxes/radios).
5. **Modal Entry Forms + Double-Submit Guards:**
   Entry forms live inside `Dialog`s triggered by toolbar buttons (`max-h-[90dvh] overflow-y-auto` on `DialogContent`) and use `submitLockRef` + `isSubmitting` to prevent duplicate submissions.
6. **Confirm before deleting (required everywhere):**
   Every destructive delete action across all modules prompts with `ConfirmDeleteDialog` (`components/ui/confirm-delete-dialog.tsx`).
7. **Icons inside components:**
   Use `data-icon="inline-start"` or `data-icon="inline-end"` for icons inside `Button`.

---

## Component Inventory

### Base UI & Interactive Primitives (`components/ui/`)

| Component | File | Base UI Primitive / Purpose |
| --- | --- | --- |
| `Avatar*` | `components/ui/avatar.tsx` | `@base-ui/react/avatar` |
| `Badge` | `components/ui/badge.tsx` | `@base-ui/react/use-render` + semantic status variants |
| `Button` | `components/ui/button.tsx` | `@base-ui/react/button` |
| `Checkbox` | `components/ui/checkbox.tsx` | `@base-ui/react/checkbox` |
| `ConfirmDeleteDialog` | `components/ui/confirm-delete-dialog.tsx` | Required confirmation dialog before single/bulk delete |
| `DataTable` | `components/ui/data-table.tsx` | Unified table with checkboxes, bulk actions, filter popover, sort, 10-row pagination & 3-dot menu |
| `Dialog*` | `components/ui/dialog.tsx` | `@base-ui/react/dialog` (mobile scrollable `max-h-[90dvh]`) |
| `DropdownMenu*` | `components/ui/dropdown-menu.tsx` | `@base-ui/react/menu` |
| `Field*` | `components/ui/field.tsx` | `@base-ui/react/field` |
| `Input` | `components/ui/input.tsx` | `@base-ui/react/input` |
| `Popover*` | `components/ui/popover.tsx` | `@base-ui/react/popover` |
| `Select*` | `components/ui/select.tsx` | `@base-ui/react/select` |
| `Separator` | `components/ui/separator.tsx` | `@base-ui/react/separator` |
| `Sheet*` | `components/ui/sheet.tsx` | `@base-ui/react/dialog` |
| `Sidebar*` | `components/ui/sidebar.tsx` | `@base-ui/react/use-render` |
| `Switch` | `components/ui/switch.tsx` | `@base-ui/react/switch` |
| `Tabs*` | `components/ui/tabs.tsx` | `@base-ui/react/tabs` |
| `Tooltip*` | `components/ui/tooltip.tsx` | `@base-ui/react/tooltip` |

### Structural & Loading Components (`components/ui/`)

- `Alert*` (`alert.tsx`), `Card*` (`card.tsx`), `Empty*` (`empty.tsx`), `Label` (`label.tsx`), `Table*` (`table.tsx`)
- `Skeleton` (`skeleton.tsx`) + Presets (`skeleton-presets.tsx`): `ButtonSkeleton`, `BadgeSkeleton`, `AvatarSkeleton`, `InputSkeleton`, `CardSkeleton`, `TableSkeleton`, `SidebarNavSkeleton`, `MobileNavSkeleton`, `DashboardOverviewSkeleton`.

### Semantic Status Badge Variants

| Variant | Semantic Token | Typical Statuses |
| --- | --- | --- |
| `success` | `--status-success` / `--status-success-bg` | Active, Configured, Approved, Settled |
| `warning` | `--status-warning` / `--status-warning-bg` | Pending, On Hold |
| `info` | `--status-info` / `--status-info-bg` | Completed, Admin Roles, Role Tags |
| `destructive` | `--destructive` | Rejected, Failed, Overdue |
| `secondary` | `--secondary` | Inactive, Archived, Neutral |

---

## `DataTable` (`components/ui/data-table.tsx`)

Used across **Overview**, **Manufacturing**, **Construction**, **Transport**, **Profiles & Access**, and **Settings**:

- **Row Checkboxes & Bulk `Actions (N)`:** Select all on page or individual rows to access **Print Selected**, **Thermal Print (BT)**, **Export CSV**, **Export XLSX**, and **Delete Selected** (with `ConfirmDeleteDialog`).
- **Unified `Filter` Popover:** Houses **Category / Status** (`Select`) and **Calendar Date Range** (`From Date` / `To Date`) with active filter badge and reset.
- **Sorting & Pagination:** Clickable sortable column headers and a **10 rows per page** default with dynamic `10 / 25 / 50 / 100` selector at the bottom.
- **3-Dot Row Menu:** **View** (details dialog), **Print** (compact slip), **Thermal Print (BT)** (`mate.bluetoothprint`), **Edit**, module-specific actions (`Export PDF`, `Approve` / `Reject`, `Mark Settled`), and **Delete** (via `ConfirmDeleteDialog`).

---

## Transitions & Motion System

- **Root View Transitions (`app/globals.css` & `components/theme-toggle.tsx`):** `200ms` `cubic-bezier(0.22, 1, 0.36, 1)` on `::view-transition-old(root)` / `::view-transition-new(root)` with `@media (prefers-reduced-motion: reduce)` disabling view transition animations.
- **Per-Component Transitions:** Compositor-friendly `opacity`, `transform`, and semantic color transitions on `Button`, `Badge`, `Card`, `TableRow`, `Avatar`, `Input`, `Separator`, `Skeleton` (`motion-safe:animate-pulse`), `Sheet`, `Dialog`, `DropdownMenu`, `Popover`, `Tooltip`, `Sidebar`, and `AppShell`.

---

## Application Shell & Feature Components

- **`AppShell` (`components/dashboard/app-shell.tsx`):** Fixed desktop `Sidebar` (`collapsible="icon"`), sticky top header (`sticky top-0 z-30`), mobile bottom navigation bar (`md:hidden`), and `isLoading` skeleton mode.
- **`BrandLogo` (`components/brand-logo.tsx`):** Theme-adaptive light/dark logos (`public/logos/`).
- **`ManufacturingManager` (`components/manufacturing/manufacturing-manager.tsx`):** Rate lock with `PencilIcon` confirmation dialog and searchable 5-per-page `Select Labours` checkbox pop-up.
- **`ConstructionManager` (`components/construction/construction-manager.tsx`):** Projects with deduplicated Manufacturing brick requirements, `Round Trip (km)`, `Site Commission / Day`, `Project PDF` export, and Mason Token approval workflow.
- **`TransportManager` (`components/transport/transport-manager.tsx`):** Load-count payouts, granite factories, drivers, vehicles, and settlement actions.
- **`ProfilesManager` (`components/profiles/profiles-manager.tsx`):** 12-role RBAC management and Roles & Access Matrix.
- **`BrickCostsManager` (`components/settings/brick-costs-manager.tsx`):** Manufacturing, Day-Wage, Delivery, and Transport Driver Load rate configuration.


## Recent UI & Workflow Additions

- **Mobile Sidebar Cancel & Outside-Click Dismissal (`components/dashboard/app-shell.tsx`, `components/ui/sidebar.tsx`, `components/ui/sheet.tsx`):** Added a mobile-only close button (`XIcon`) at the top-right of `AppSidebarBrandHeader`, auto-close on mobile nav tap, and explicit `modal` + `onOverlayClick` backdrop dismissal.
- **Manufacturing Manager (`components/manufacturing/manufacturing-manager.tsx`):**
  - **Brick Delivery:** Active-only searchable `Select Active Project` pop-up (5 per page), project brick-requirement syncing, `None` option for Vehicle and Driver, and **Duplicate** row action with confirmation dialog.
  - **Day-Wage Labour Work:** Single-token submission for multiple selected labours, active `Project` picker, and fixed 1-day-per-token calculation.
  - **Dynamic Section Statistics:** Hidden by default behind **Show Statistics / Hide Statistics**; renders section-specific KPIs (Tokens: bricks manufactured & cement used by brick type with **Unwrap / Wrap**, pay by brick type; Deliveries: bricks delivered by brick type with **Unwrap / Wrap**, pay by brick type, driver-wise loads; Day-Wage: `Role × workers` shifts and pay by role). Automatically updates from active table filters or ticked checkboxes (`N selected` badge) and exports into CSV/XLSX summaries (excluded from thermal prints).
- **`DataTable` (`components/ui/data-table.tsx`):** Added **Labour** filter (`labourOptions` + `getLabourValues`) inside the Filter popover, `onPageSizeChange`, `onFilteredDataChange`, `onSelectedRowsChange`, and `getExportSummaryRows` (for CSV/XLSX summaries).
- **Transport Manager (`components/transport/transport-manager.tsx`):** Removed manual `Own-Project Brick Delivery` entry (auto-logged from Manufacturing deliveries), removed Assigned Driver from Vehicles, and added `Average Mileage (km/L)` to Vehicles.
- **Settings (`components/settings/brick-costs-manager.tsx`):** Selectable active vehicles in `Add Transport Driver Load Rate` and `Edit Transport Driver Load Rate`.
- **Consistent Loading & Update States:** All DB-connected Add buttons disable during initial load, inline Approve/Reject/Settle actions guard against double-clicks, and Edit dialogs display **Update** / **Updating...**.

- **Authentication & Avatars (`components/auth/login-form.tsx`, `components/profiles/profiles-manager.tsx`, `components/dashboard/app-shell.tsx`):**
  - `LoginForm`: Sign-In only form with password visibility toggle and `suppressHydrationWarning` on inputs for browser-extension compatibility.
  - `ProfilesManager` & `AppShell`: Renders `AvatarImage` via `resolveProfileAvatar()`; Super Admin (`admin`) gets UploadThing `Upload` and DiceBear style/randomize controls in Add/Edit Profile dialogs.
- **Semantic Badges & Date Formatting:** `DD/MM/YYYY` date display across all tables/dialogs, `Day` (`warning`) / `Night` (`info`) shift badges, deterministic semantic role badges (`getRoleBadgeVariant()`), and `Slurry` (`info`) / `Bricks` (`success`) / `Raw Material` (`warning`) transport load badges.
