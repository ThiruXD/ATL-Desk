import {
  FactoryIcon,
  HammerIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  ShieldCheckIcon,
  TruckIcon,
  UserCheckIcon,
  UserIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  title: string
  href: string
  icon: LucideIcon
  mobileNav?: boolean
}

export const DASHBOARD_NAV_ITEMS: readonly NavItem[] = [
  {
    title: "Overview",
    href: "/",
    icon: LayoutDashboardIcon,
    mobileNav: true,
  },
  {
    title: "Manufacturing",
    href: "/manufacturing",
    icon: FactoryIcon,
    mobileNav: true,
  },
  {
    title: "Construction",
    href: "/construction",
    icon: HammerIcon,
    mobileNav: true,
  },
  {
    title: "Transport",
    href: "/transport",
    icon: TruckIcon,
    mobileNav: true,
  },
  {
    title: "Labour Manager",
    href: "/labour-manager/assigned-labours",
    icon: UsersIcon,
    mobileNav: false,
  },
  {
    title: "Labour Portal",
    href: "/labour",
    icon: UserCheckIcon,
    mobileNav: false,
  },
  {
    title: "Profiles & Access",
    href: "/profiles",
    icon: ShieldCheckIcon,
    mobileNav: false,
  },
  {
    title: "Settings",
    href: "/settings",
    icon: SettingsIcon,
    mobileNav: false,
  },
]

export const LABOUR_MANAGER_NAV_ITEMS: readonly NavItem[] = [
  {
    title: "Manufacturing",
    href: "/labour-manager/manufacturing",
    icon: FactoryIcon,
    mobileNav: true,
  },
  {
    title: "Assigned Labours",
    href: "/labour-manager/assigned-labours",
    icon: UsersIcon,
    mobileNav: true,
  },
  {
    title: "Profile",
    href: "/labour-manager/profile",
    icon: UserIcon,
    mobileNav: true,
  },
]

export const LABOUR_NAV_ITEMS: readonly NavItem[] = [
  {
    title: "Labour Portal",
    href: "/labour",
    icon: UserCheckIcon,
    mobileNav: true,
  },
]

export function getNavItemsForRole(
  role: string | null | undefined
): readonly NavItem[] {
  if (role === "labour_manager") return LABOUR_MANAGER_NAV_ITEMS
  if (role === "labour") return LABOUR_NAV_ITEMS
  return DASHBOARD_NAV_ITEMS
}
