"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  ChevronsUpDownIcon,
  DownloadIcon,
  KeyRoundIcon,
  LogInIcon,
  LogOutIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UserIcon,
  XIcon,
} from "lucide-react"

import { BrandLogo } from "@/components/brand-logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { downloadProfileImage, isDiceBearUrl } from "@/lib/avatar"
import { signOut, useSession } from "@/lib/auth-client"
import {
  canRoleAccessRoute,
  getDefaultRouteForRole,
  isValidRole,
  ROLE_METADATA,
} from "@/lib/rbac"
import { Button } from "@/components/ui/button"
import { DiceBearAvatarDialog } from "@/components/ui/dicebear-avatar-dialog"
import { FlippableAvatar } from "@/components/ui/flippable-avatar"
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
  useSidebar,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { DASHBOARD_NAV_ITEMS, getNavItemsForRole } from "./nav-config"

interface AppShellProps {
  children: React.ReactNode
  title?: string
  isLoading?: boolean
}

function AppSidebarBrandHeader() {
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <SidebarHeader>
      <SidebarMenu>
        <SidebarMenuItem className="flex items-center justify-between gap-2">
          <SidebarMenuButton
            size="lg"
            className="flex-1"
            render={
              <Link
                href="/"
                onClick={() => {
                  if (isMobile) setOpenMobile(false)
                }}
              />
            }
          >
            <BrandLogo size={32} />
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-semibold">ATL Desk</span>
              <span className="truncate text-xs text-muted-foreground">
                ERP &amp; Field Ops
              </span>
            </div>
          </SidebarMenuButton>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setOpenMobile(false)}
            aria-label="Close sidebar"
            className="shrink-0 text-muted-foreground hover:text-foreground md:hidden"
          >
            <XIcon className="size-4" />
          </Button>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarHeader>
  )
}

function AppSidebarNav({
  pathname,
  isLoading,
  role,
}: {
  pathname: string
  isLoading: boolean
  role: string | null | undefined
}) {
  const { isMobile, setOpenMobile } = useSidebar()

  if (isLoading) {
    return <SidebarNavSkeleton items={DASHBOARD_NAV_ITEMS.length} />
  }

  const visibleItems = getNavItemsForRole(role)

  return (
    <SidebarMenu>
      {visibleItems.map((item) => {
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
              render={
                <Link
                  href={item.href}
                  onClick={() => {
                    if (isMobile) setOpenMobile(false)
                  }}
                />
              }
            >
              <Icon />
              <span>{item.title}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )
      })}
    </SidebarMenu>
  )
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
  const router = useRouter()
  const { data: session, isPending: isSessionPending, refetch } = useSession()
  const [avatarDialogOpen, setAvatarDialogOpen] = React.useState(false)
  const [isSavingAvatar, setIsSavingAvatar] = React.useState(false)
  const [localDicebearUrl, setLocalDicebearUrl] = React.useState<string | null>(
    null
  )
  const sessionUser = session?.user as
    | {
      name?: string
      email?: string
      role?: string
      image?: string | null
      dicebearUrl?: string | null
    }
    | undefined
  const rawRole = sessionUser?.role ?? null
  const activeDicebearUrl = localDicebearUrl ?? sessionUser?.dicebearUrl ?? null
  const navRole =
    rawRole ??
    (pathname.startsWith("/labour-manager")
      ? "labour_manager"
      : pathname.startsWith("/labour")
        ? "labour"
        : null)
  const navLoading = isLoading || (isSessionPending && !navRole)
  const userName = sessionUser?.name?.trim() || "ATL Operator"
  const userRole = isValidRole(rawRole)
    ? ROLE_METADATA[rawRole].label
    : sessionUser
      ? "Operator"
      : "Not signed in"
  const userInitials = userName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "AD"

  const allowedNavItems = React.useMemo(() => {
    const items = getNavItemsForRole(navRole)
    if (!rawRole) return items
    return items.filter((item) => canRoleAccessRoute(rawRole, item.href))
  }, [navRole, rawRole])
  const mobileItems = allowedNavItems.filter((item) => item.mobileNav)

  React.useEffect(() => {
    if (!isSessionPending && !sessionUser) {
      let cancelled = false
      void refetch().then((res) => {
        if (cancelled) return
        const freshUser = (res as { data?: { user?: unknown } } | undefined)
          ?.data?.user
        if (!freshUser) {
          router.replace("/login")
        }
      })
      return () => {
        cancelled = true
      }
    }
    if (sessionUser && !canRoleAccessRoute(rawRole, pathname)) {
      router.replace(getDefaultRouteForRole(rawRole))
    }
  }, [isSessionPending, sessionUser, rawRole, pathname, router, refetch])

  async function handleSignOut() {
    await signOut()
    router.push("/login")
    router.refresh()
  }

  if (!isSessionPending && !sessionUser) {
    return null
  }

  if (sessionUser && !canRoleAccessRoute(rawRole, pathname)) {
    return null
  }

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <AppSidebarBrandHeader />

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Workspace</SidebarGroupLabel>
            <SidebarGroupContent>
              <AppSidebarNav
                pathname={pathname}
                isLoading={navLoading}
                role={navRole}
              />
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
                    <FlippableAvatar
                      image={sessionUser?.image}
                      dicebearUrl={activeDicebearUrl}
                      seed={sessionUser?.email || userName}
                      name={userName}
                      initials={userInitials}
                    />
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-medium">{userName}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {userRole}
                      </span>
                    </div>
                    <ChevronsUpDownIcon className="text-muted-foreground" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent side="top" align="end">
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>
                        {sessionUser ? userName : "Operator Account"}
                      </DropdownMenuLabel>
                      {canRoleAccessRoute(rawRole, "/profiles") && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => router.push("/profiles")}
                          >
                            <UserIcon />
                            <span>Profile</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => router.push("/profiles")}
                          >
                            <ShieldCheckIcon />
                            <span>Role &amp; Permissions</span>
                          </DropdownMenuItem>
                        </>
                      )}
                      {sessionUser && (
                        <DropdownMenuItem
                          onClick={() => setAvatarDialogOpen(true)}
                        >
                          <SparklesIcon />
                          <span>Edit Avatar</span>
                        </DropdownMenuItem>
                      )}
                      {sessionUser?.image?.trim() &&
                        !isDiceBearUrl(sessionUser.image) && (
                        <DropdownMenuItem
                          onClick={() =>
                            void downloadProfileImage(
                              sessionUser.image!,
                              userName
                            )
                          }
                        >
                          <DownloadIcon />
                          <span>Download Profile Image</span>
                        </DropdownMenuItem>
                      )}
                      {sessionUser?.email && (
                        <DropdownMenuItem
                          onClick={async () => {
                            await fetch("/api/auth/password-reset-otp", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                email: sessionUser.email,
                              }),
                            })
                            router.push(
                              `/reset-password?email=${encodeURIComponent(sessionUser.email!)}`
                            )
                          }}
                        >
                          <KeyRoundIcon />
                          <span>Reset Password</span>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      {sessionUser ? (
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => void handleSignOut()}
                        >
                          <LogOutIcon />
                          <span>Sign out</span>
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onClick={() => router.push("/login")}>
                          <LogInIcon />
                          <span>Sign in</span>
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>

        <SidebarRail />
      </Sidebar>

      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background/95 px-3 backdrop-blur transition-colors duration-200 sm:px-4">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <BrandLogo size={22} className="md:hidden" />
            <h1 className="text-sm font-semibold">{title}</h1>
          </div>
          <ThemeToggle />
        </header>

        <main className="flex min-w-0 flex-1 flex-col gap-4 p-3 pb-20 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200 sm:gap-6 sm:p-6 md:pb-6">
          {children}
        </main>
      </SidebarInset>

      {/* Mobile bottom navigation for field users */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {navLoading ? (
          <MobileNavSkeleton items={mobileItems.length} />
        ) : (
          <ul className="grid h-14 auto-cols-fr grid-flow-col items-center">
            {mobileItems.map((item) => {
              const Icon = item.icon
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href)

              return (
                <li key={item.title} className="h-full min-w-0">
                  <Link
                    href={item.href}
                    className={cn(
                      "flex h-full flex-col items-center justify-center gap-0.5 px-1 text-[11px] leading-tight transition-[color,transform] duration-150 ease-out active:scale-95",
                      isActive
                        ? "font-medium text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className="max-w-full truncate">{item.title}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </nav>

      {sessionUser && (
        <DiceBearAvatarDialog
          open={avatarDialogOpen}
          onOpenChange={setAvatarDialogOpen}
          name={userName}
          seed={sessionUser.email || userName}
          image={sessionUser.image}
          dicebearUrl={activeDicebearUrl ?? ""}
          isSaving={isSavingAvatar}
          onSave={async (newUrl) => {
            setIsSavingAvatar(true)
            try {
              const res = await fetch("/api/profiles/avatar", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ dicebearUrl: newUrl }),
              })
              if (res.ok) {
                setLocalDicebearUrl(newUrl)
                setAvatarDialogOpen(false)
                await refetch()
                router.refresh()
              }
            } finally {
              setIsSavingAvatar(false)
            }
          }}
        />
      )}
    </SidebarProvider>
  )
}
