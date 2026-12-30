# ATL Desk — UI Components & Base UI Guide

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
4. **Icons inside components:**
   - Use `data-icon="inline-start"` or `data-icon="inline-end"` for icons inside `Button`.
   - Do not add manual `size-4` / `w-4 h-4` classes to icons inside shadcn/Base UI components.
5. **Transitions & Reduced Motion:**
   - All components use compositor-friendly transitions (`opacity`, `transform`, `colors`) and respect `@media (prefers-reduced-motion: reduce)` and `motion-safe:`.
   - Theme switching in `components/theme-toggle.tsx` uses `document.startViewTransition()` when supported.

---

## Component Inventory

### Base UI Primitive Components (`components/ui/`)

| Component | File | Base UI Primitive | Skeleton Counterpart |
| --- | --- | --- | --- |
| `Avatar`, `AvatarImage`, `AvatarFallback` | `components/ui/avatar.tsx` | `@base-ui/react/avatar` | `AvatarSkeleton` |
| `Badge` | `components/ui/badge.tsx` | `@base-ui/react/use-render` + `merge-props` | `BadgeSkeleton` |
| `Button` | `components/ui/button.tsx` | `@base-ui/react/button` | `ButtonSkeleton` |
| `DropdownMenu*` | `components/ui/dropdown-menu.tsx` | `@base-ui/react/menu` | — |
| `Input` | `components/ui/input.tsx` | `@base-ui/react/input` | `InputSkeleton` |
| `Separator` | `components/ui/separator.tsx` | `@base-ui/react/separator` | — |
| `Sheet*` | `components/ui/sheet.tsx` | `@base-ui/react/dialog` | — |
| `Sidebar*` | `components/ui/sidebar.tsx` | `@base-ui/react/use-render` + `merge-props` | `SidebarMenuSkeleton`, `SidebarNavSkeleton` |
| `Tooltip*` | `components/ui/tooltip.tsx` | `@base-ui/react/tooltip` | — |

### Structural & Loading Components (`components/ui/`)

| Component | File | Purpose | Skeleton Counterpart |
| --- | --- | --- | --- |
| `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` | `components/ui/card.tsx` | Full card composition | `CardSkeleton` |
| `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell` | `components/ui/table.tsx` | Semantic data tables | `TableSkeleton` |
| `Skeleton` | `components/ui/skeleton.tsx` | Base `motion-safe:animate-pulse` placeholder | — |
| Skeleton Presets | `components/ui/skeleton-presets.tsx` | Composite loading skeletons | `DashboardOverviewSkeleton`, `MobileNavSkeleton` |

### Application Shell & Controls (`components/`)

- **`AppShell` (`components/dashboard/app-shell.tsx`):**
  - Desktop: Collapsible left `Sidebar` (`collapsible="icon"`) with `SidebarMenuButton` (`render={<Link />}`), footer `DropdownMenu` account switcher, and `SidebarRail`.
  - Mobile: Fixed bottom navigation bar (`md:hidden`) for field users.
  - Loading: Accepts `isLoading?: boolean` (used automatically by `app/loading.tsx`) to render `SidebarNavSkeleton`, `AvatarSkeleton`, and `MobileNavSkeleton`.
- **`ThemeToggle` (`components/theme-toggle.tsx`):**
  - Composes `Tooltip` + `TooltipTrigger` (`render={<Button />}`) + `next-themes` + `document.startViewTransition()`.
- **`PwaRegister` (`components/pwa-register.tsx`):**
  - Registers `/sw.js` on mount for offline app-shell caching.
