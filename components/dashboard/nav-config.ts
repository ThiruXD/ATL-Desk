import {
  ClipboardListIcon,
  FileSpreadsheetIcon,
  FolderKanbanIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  ShieldCheckIcon,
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
    title: "Projects",
    href: "/#projects",
    icon: FolderKanbanIcon,
    mobileNav: true,
  },
  {
    title: "Field Entries",
    href: "/#entries",
    icon: ClipboardListIcon,
    mobileNav: true,
  },
  {
    title: "Exports",
    href: "/#exports",
    icon: FileSpreadsheetIcon,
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
