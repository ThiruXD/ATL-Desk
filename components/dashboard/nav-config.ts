import {
  FactoryIcon,
  HammerIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  ShieldCheckIcon,
  TruckIcon,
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
