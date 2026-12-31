# ATL Desk — UI Components, Transitions & Skeletons Guide

ATL Desk uses **`shadcn/ui`** configured with the **`base-mira`** style (`@base-ui/react`) and Tailwind CSS v4.

## Core Base UI Conventions

1. **Use `render` instead of `asChild`:**
   Base UI replaces Radix's `asChild` with the `render` prop on triggers, links, and interactive primitives:
   ```tsx
   <TooltipTrigger render={<Button variant="ghost" size="icon" />}>
     <SunIcon />
   </TooltipTrigger>
   ```
2. **Non-button `render` targets on `Button`:**
   When `<Button render={<Link href="/" />} />` renders an `<a>` / `<Link>` instead of a `<button>`, pass `nativeButton={false}`:
   ```tsx
   <Button render={<Link href="/" />} nativeButton={false}>
     Return to Dashboard
   </Button>
   ```
3. **Group items inside their group wrapper:**
   - `DropdownMenuItem` inside `DropdownMenuGroup`
   - `SelectItem` inside `SelectGroup` (with `items` prop on `Select` root)
   - `TabsTrigger` inside `TabsList`
4. **Form layout:**
   - Use `FieldGroup` + `Field` + `FieldLabel` + `FieldDescription` with `data-invalid` on `Field` and `aria-invalid` on the control.
5. **Icons inside components:**
   - Use `data-icon="inline-start"` or `data-icon="inline-end"` for icons inside `Button`.
   - Do not add manual `size-4` / `w-4 h-4` classes to icons inside shadcn/Base UI components.
6. **Confirm before deleting (required everywhere):**
   - Every destructive delete action across all modules must prompt with `ConfirmDeleteDialog` (`components/ui/confirm-delete-dialog.tsx`) before executing the mutation.

---

## Component Inventory

### Base UI Primitive Components (`components/ui/`)

| Component | File | Base UI Primitive | Skeleton Counterpart |
| --- | --- | --- | --- |
| `Avatar`, `AvatarImage`, `AvatarFallback` | `components/ui/avatar.tsx` | `@base-ui/react/avatar` | `AvatarSkeleton` |
| `Badge` | `components/ui/badge.tsx` | `@base-ui/react/use-render` + `merge-props` | `BadgeSkeleton` |
| `Button` | `components/ui/button.tsx` | `@base-ui/react/button` | `ButtonSkeleton` |
| `Dialog*` | `components/ui/dialog.tsx` | `@base-ui/react/dialog` | — |
| `DropdownMenu*` | `components/ui/dropdown-menu.tsx` | `@base-ui/react/menu` | — |
| `Field*` | `components/ui/field.tsx` | `@base-ui/react/field` | — |
| `Input` | `components/ui/input.tsx` | `@base-ui/react/input` | `InputSkeleton` |
| `Separator` | `components/ui/separator.tsx` | `@base-ui/react/separator` | — |
| `Sheet*` | `components/ui/sheet.tsx` | `@base-ui/react/dialog` | — |
| `Sidebar*` | `components/ui/sidebar.tsx` | `@base-ui/react/use-render` + `merge-props` | `SidebarMenuSkeleton`, `SidebarNavSkeleton` |
| `Tabs*` | `components/ui/tabs.tsx` | `@base-ui/react/tabs` | — |
| `Tooltip*` | `components/ui/tooltip.tsx` | `@base-ui/react/tooltip` | — |

### Structural & Feedback Components (`components/ui/`)

| Component | File | Purpose | Skeleton Counterpart |
| --- | --- | --- | --- |
| `Alert`, `AlertTitle`, `AlertDescription` | `components/ui/alert.tsx` | Error & setup callouts | — |
| `ConfirmDeleteDialog` | `components/ui/confirm-delete-dialog.tsx` | Required confirmation dialog before any delete | — |
| `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` | `components/ui/card.tsx` | Full card composition | `CardSkeleton` |
| `Empty`, `EmptyHeader`, `EmptyMedia`, `EmptyTitle`, `EmptyDescription` | `components/ui/empty.tsx` | Empty state displays | — |
| `Label` | `components/ui/label.tsx` | Accessible form labels | — |
| `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell` | `components/ui/table.tsx` | Semantic data tables | `TableSkeleton` |
| `Skeleton` | `components/ui/skeleton.tsx` | Base `motion-safe:animate-pulse` placeholder | — |
| Skeleton Presets | `components/ui/skeleton-presets.tsx` | Composite loading skeletons | `DashboardOverviewSkeleton`, `MobileNavSkeleton` |

### Semantic Status Badge Variants

`Badge` supports semantic status variants backed by CSS theme tokens in `app/globals.css` (adapting automatically for light and dark themes):

| Variant | Semantic Token | Typical Statuses |
| --- | --- | --- |
| `success` | `--status-success` / `--status-success-bg` | Active, Configured, Completed, Paid |
| `warning` | `--status-warning` / `--status-warning-bg` | Pending, On Hold, Expiring |
| `info` | `--status-info` / `--status-info-bg` | In Progress, Synced, Draft |
| `destructive` | `--destructive` | Failed, Overdue, Revoked |
| `secondary` | `--secondary` | Archived, Inactive, Neutral |

---

## Transitions & Motion System

All transitions stay on the compositor (`opacity`, `transform`) or animate lightweight color/border tokens while respecting `prefers-reduced-motion`.

### 1. Root View Transitions (`app/globals.css` & `components/theme-toggle.tsx`)

- `app/globals.css` configures `::view-transition-old(root)` and `::view-transition-new(root)` with `200ms` `cubic-bezier(0.22, 1, 0.36, 1)` timing.
- `@media (prefers-reduced-motion: reduce)` disables `::view-transition-group(*)`, `::view-transition-old(*)`, and `::view-transition-new(*)` animations.
- `ThemeToggle` wraps `setTheme(...)` in `document.startViewTransition()` when supported and when `prefers-reduced-motion` is not active, falling back to an immediate theme update otherwise.

### 2. Per-Component Transition Behavior

| Component | Transition Details |
| --- | --- |
| `Button` (`components/ui/button.tsx`) | `transition-all` + `active:not-aria-[haspopup]:translate-y-px` press feedback |
| `Badge` (`components/ui/badge.tsx`) | `transition-all` for hover/focus ring states |
| `Card` (`components/ui/card.tsx`) | `transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out` |
| `TableRow` (`components/ui/table.tsx`) | `transition-colors` on hover and selection |
| `Avatar` (`components/ui/avatar.tsx`) | `transition-transform` on root, `transition-opacity` on `AvatarImage`, `transition-colors` on `AvatarFallback` |
| `Input` (`components/ui/input.tsx`) | `transition-colors` on focus/validation states |
| `Separator` (`components/ui/separator.tsx`) | `transition-colors duration-200` |
| `Skeleton` (`components/ui/skeleton.tsx`) | `transition-opacity duration-200` + `motion-safe:animate-pulse` |
| `Sheet` / `Dialog` | Backdrop `transition-opacity` + panel `data-starting-style` / `data-ending-style` slide & fade |
| `DropdownMenu` / `Tooltip` | `data-open:animate-in` / `data-closed:animate-out` with fade, zoom, and directional slide |
| `Sidebar` (`components/ui/sidebar.tsx`) | `transition-[left,right,width]` (`200ms ease-linear`) for desktop collapse/expand |
| `AppShell` (`components/dashboard/app-shell.tsx`) | Header `transition-colors`, `main` `motion-safe:animate-in motion-safe:fade-in-0`, mobile bottom-nav `transition-[color,transform] active:scale-95` |

---

## Skeletons & Loading States

Base `Skeleton` (`components/ui/skeleton.tsx`) uses `motion-safe:animate-pulse` so users with reduced motion enabled do not see continuous pulsing.

### Available Skeleton Presets (`components/ui/skeleton-presets.tsx`)

| Preset | Props | Matches |
| --- | --- | --- |
| `ButtonSkeleton` | `size?: "sm" \| "default" \| "lg" \| "icon"`, `className?` | `Button` |
| `BadgeSkeleton` | `className?` | `Badge` |
| `AvatarSkeleton` | `size?: "sm" \| "default" \| "lg"`, `className?` | `Avatar` |
| `InputSkeleton` | `className?` | `Input` |
| `CardSkeleton` | `showFooter?: boolean`, `lines?: number`, `className?` | `Card` |
| `TableSkeleton` | `columns?: number`, `rows?: number`, `className?` | `Table` |
| `SidebarNavSkeleton` | `items?: number` | `SidebarMenu` (via `SidebarMenuSkeleton`) |
| `MobileNavSkeleton` | `items?: number` | Mobile bottom navigation bar |
| `DashboardOverviewSkeleton` | — | 4 KPI `CardSkeleton`s + `TableSkeleton` |

Route-level loading states are wired in `app/loading.tsx` and `app/settings/loading.tsx` using `<AppShell isLoading><DashboardOverviewSkeleton /></AppShell>`.

---

## Application Shell, Brand & Feature Components

- **`AppShell` (`components/dashboard/app-shell.tsx`):**
  - Desktop: Collapsible left `Sidebar` (`collapsible="icon"`) with `BrandLogo`, `SidebarMenuButton` (`render={<Link />}`), footer `DropdownMenu` account switcher, and `SidebarRail`.
  - Mobile: Fixed bottom navigation bar (`md:hidden`) for field users, plus `useIsMobile` (`hooks/use-mobile.ts` via `useSyncExternalStore`).
- **`BrandLogo` (`components/brand-logo.tsx`):**
  - Renders `public/logos/atl-logo-light.png` in light mode and `public/logos/atl-logo-dark.png` in dark mode (`dark:hidden` / `dark:block`), plus `variant="mark"` (`atl-logo-mark.png`).
- **`ThemeToggle` (`components/theme-toggle.tsx`):**
  - Composes `Tooltip` + `TooltipTrigger` (`render={<Button />}`) + `next-themes` + `document.startViewTransition()`.
- **`BrickCostsManager` (`components/settings/brick-costs-manager.tsx`):**
  - Manages **Labour Manufacturing (Per Brick)**, **Labour Day-Wage (Per Day)**, and **Labour Delivery (Per Brick)** rates via `/api/settings/brick-costs` with `Tabs`, `FieldGroup`/`Field`, `Dialog` editor, `Empty` states, `Alert` feedback, and `CardSkeleton`/`TableSkeleton` loading states.
- **`PwaRegister` (`components/pwa-register.tsx`):**
  - Registers `/sw.js` in production and clears stale service workers/caches in development.
