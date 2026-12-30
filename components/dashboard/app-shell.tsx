"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ChevronsUpDownIcon,
  LayersIcon,
  LogOutIcon,
  ShieldCheckIcon,
  UserIcon,
} from "lucide-react"

import { ThemeToggle } from "@/components/theme-toggle"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import {
  AvatarSkeleton,
  MobileNavSkeleton,
  SidebarNavSkeleton,
} from "@/components/ui/skeleton-presets"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { DASHBOARD_NAV_ITEMS } from "./nav-config"

interface AppShellProps {
  children: React.ReactNode
  title?: string
  isLoading?: boolean
}

/**
 * Responsive dashboard shell:
 * - Desktop: collapsible left sidebar (`collapsible="icon"`)
 * - Mobile field users: fixed bottom navigation bar + slide-over sheet trigger
 */
export function AppShell({
  children,
  title = "Dashboard",
  isLoading = false,
}: AppShellProps) {
  const pathname = usePathname()
  const mobileItems = DASHBOARD_NAV_ITEMS.filter((item) => item.mobileNav)

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" render={<Link href="/" />}>
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <LayersIcon />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">ATL Desk</span>
                  <span className="truncate text-xs text-muted-foreground">
                    ERP &amp; Field Ops
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Workspace</SidebarGroupLabel>
            <SidebarGroupContent>
              {isLoading ? (
                <SidebarNavSkeleton items={DASHBOARD_NAV_ITEMS.length} />
              ) : (
                <SidebarMenu>
                  {DASHBOARD_NAV_ITEMS.map((item) => {
                    const Icon = item.icon
                    const isActive =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname.startsWith(item.href)

                    return (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          isActive={isActive}
                          tooltip={item.title}
                          render={<Link href={item.href} />}
                        >
                          <Icon />
                          <span>{item.title}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              )}
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              {isLoading ? (
                <SidebarMenuButton size="lg" tooltip="Account & Role">
                  <AvatarSkeleton />
                  <div className="grid flex-1 gap-1.5">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-2.5 w-20" />
                  </div>
                </SidebarMenuButton>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <SidebarMenuButton size="lg" tooltip="Account & Role" />
                    }
                  >
                    <Avatar>
                      <AvatarFallback>AD</AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-medium">ATL Operator</span>
                      <span className="truncate text-xs text-muted-foreground">
                        Better Auth RBAC
                      </span>
                    </div>
                    <ChevronsUpDownIcon className="text-muted-foreground" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent side="top" align="end">
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>Operator Account</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem>
                        <UserIcon />
                        <span>Profile</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <ShieldCheckIcon />
                        <span>Role &amp; Permissions</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive">
                        <LogOutIcon />
                        <span>Sign out</span>
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>

        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-4 transition-colors duration-200">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <h1 className="text-sm font-semibold">{title}</h1>
          </div>
          <ThemeToggle />
        </header>

        <main className="flex flex-1 flex-col gap-6 p-4 pb-20 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200 md:p-6 md:pb-6">
          {children}
        </main>
      </SidebarInset>

      {/* Mobile bottom navigation for field users */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur md:hidden"
      >
        {isLoading ? (
          <MobileNavSkeleton items={mobileItems.length} />
        ) : (
          <ul className="grid h-16 grid-cols-4 items-center">
            {mobileItems.map((item) => {
              const Icon = item.icon
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href)

              return (
                <li key={item.title} className="h-full">
                  <Link
                    href={item.href}
                    className={cn(
                      "flex h-full flex-col items-center justify-center gap-1 text-xs transition-[color,transform] duration-150 ease-out active:scale-95",
                      isActive
                        ? "font-medium text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="size-4" />
                    <span className="truncate">{item.title}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </nav>
    </SidebarProvider>
  )
}
