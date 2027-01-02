export const USER_ROLES = [
  "admin",
  "manufacture_admin",
  "construction_admin",
  "transport_admin",
  "dealers_affiliates_admin",
  "labour_manager",
  "labour",
  "mason",
  "driver",
  "dealer",
  "affiliate",
  "granite_factory",
] as const

export type UserRole = (typeof USER_ROLES)[number]

export type Permission =
  | "overview:pnl"
  | "manufacturing:read"
  | "manufacturing:write"
  | "manufacturing:export"
  | "manufacturing:month_close"
  | "labour_attendance:read"
  | "labour_attendance:write"
  | "labour_ledger:own"
  | "construction:read"
  | "construction:write"
  | "construction:approve_tokens"
  | "construction:submit_tokens"
  | "construction:close_project"
  | "construction:export"
  | "transport:read"
  | "transport:write"
  | "transport:own_loads"
  | "transport:factory_portal"
  | "transport:settlements"
  | "dealers:read"
  | "dealers:write"
  | "dealers:own_orders"
  | "affiliates:read"
  | "affiliates:write"
  | "affiliates:own_referrals"
  | "commissions:payout"
  | "settings:read"
  | "settings:write"
  | "archives:purge"
  | "users:manage"

export interface RoleMetadata {
  role: UserRole
  label: string
  vertical:
    | "All Verticals"
    | "Manufacturing"
    | "Construction"
    | "Transport"
    | "Dealers & Affiliates"
  scope: string
  isAdminTier: boolean
}

export const ROLE_METADATA: Record<UserRole, RoleMetadata> = {
  admin: {
    role: "admin",
    label: "Super Admin",
    vertical: "All Verticals",
    scope:
      "Super admin: full P&L overview, all 4 verticals, B2 exports, month-close/settlement, user management",
    isAdminTier: true,
  },
  manufacture_admin: {
    role: "manufacture_admin",
    label: "Manufacture Admin",
    vertical: "Manufacturing",
    scope:
      "Full control of Manufacturing business: daily brick tokens, brick deliveries, day-wage labours, .csv/.xlsx exports & month-close",
    isAdminTier: true,
  },
  construction_admin: {
    role: "construction_admin",
    label: "Construction Admin",
    vertical: "Construction",
    scope:
      "Full control of Construction business: projects, bricklaying token approvals, project close & final PDF/CSV export",
    isAdminTier: true,
  },
  transport_admin: {
    role: "transport_admin",
    label: "Transport Admin",
    vertical: "Transport",
    scope:
      "Full control of Transport business: granite factories, drivers, vehicles, slurry haulage, own-project brick deliveries, raw material loads & settlements",
    isAdminTier: true,
  },
  dealers_affiliates_admin: {
    role: "dealers_affiliates_admin",
    label: "Dealers & Affiliates Admin",
    vertical: "Dealers & Affiliates",
    scope:
      "Full control of Dealers & Affiliates: orders, referrals, pricing, dispatch status & commission payouts",
    isAdminTier: true,
  },
  labour_manager: {
    role: "labour_manager",
    label: "Labour Manager",
    vertical: "Manufacturing",
    scope:
      "Read and view assigned labours, manufacturing tokens, deliveries, and day-wage records",
    isAdminTier: false,
  },
  labour: {
    role: "labour",
    label: "Labour",
    vertical: "Manufacturing",
    scope:
      "Assigned day-wage works, manufacturing token shares & payout/advance ledger",
    isAdminTier: false,
  },
  mason: {
    role: "mason",
    label: "Mason",
    vertical: "Construction",
    scope:
      "Construction projects & bricklaying floor tokens (submitted for approval)",
    isAdminTier: false,
  },
  driver: {
    role: "driver",
    label: "Driver",
    vertical: "Transport",
    scope:
      "Own daily transport loads (granite slurry, brick deliveries, raw materials) & settlement status",
    isAdminTier: false,
  },
  dealer: {
    role: "dealer",
    label: "Dealer",
    vertical: "Dealers & Affiliates",
    scope:
      "Brick orders, dispatch status, quotes & billing/payment ledger",
    isAdminTier: false,
  },
  affiliate: {
    role: "affiliate",
    label: "Affiliate",
    vertical: "Dealers & Affiliates",
    scope: "Referred projects & commission ledger",
    isAdminTier: false,
  },
  granite_factory: {
    role: "granite_factory",
    label: "Granite Factory",
    vertical: "Transport",
    scope:
      "B2B client portal (Transport): slurry loads from their factory, drivers & settlement balance",
    isAdminTier: false,
  },
}

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  admin: [
    "overview:pnl",
    "manufacturing:read",
    "manufacturing:write",
    "manufacturing:export",
    "manufacturing:month_close",
    "labour_attendance:read",
    "labour_attendance:write",
    "construction:read",
    "construction:write",
    "construction:approve_tokens",
    "construction:close_project",
    "construction:export",
    "transport:read",
    "transport:write",
    "transport:settlements",
    "dealers:read",
    "dealers:write",
    "affiliates:read",
    "affiliates:write",
    "commissions:payout",
    "settings:read",
    "settings:write",
    "archives:purge",
    "users:manage",
  ],
  manufacture_admin: [
    "manufacturing:read",
    "manufacturing:write",
    "manufacturing:export",
    "manufacturing:month_close",
    "labour_attendance:read",
    "labour_attendance:write",
    "settings:read",
    "settings:write",
  ],
  construction_admin: [
    "construction:read",
    "construction:write",
    "construction:approve_tokens",
    "construction:close_project",
    "construction:export",
    "settings:read",
  ],
  transport_admin: [
    "transport:read",
    "transport:write",
    "transport:settlements",
    "settings:read",
  ],
  dealers_affiliates_admin: [
    "dealers:read",
    "dealers:write",
    "affiliates:read",
    "affiliates:write",
    "commissions:payout",
    "settings:read",
  ],
  labour_manager: [
    "manufacturing:read",
    "labour_attendance:read",
    "settings:read",
  ],
  labour: ["labour_ledger:own"],
  mason: ["construction:read", "construction:submit_tokens"],
  driver: ["transport:own_loads"],
  dealer: ["dealers:own_orders"],
  affiliate: ["affiliates:own_referrals"],
  granite_factory: ["transport:factory_portal"],
}

export function isValidRole(role: string | null | undefined): role is UserRole {
  return Boolean(role && USER_ROLES.includes(role as UserRole))
}

export function getRoleMetadata(role: string | null | undefined): RoleMetadata {
  if (isValidRole(role)) {
    return ROLE_METADATA[role]
  }
  return ROLE_METADATA.labour
}

/**
 * Checks whether a given RBAC role grants the requested permission.
 */
export function hasPermission(
  role: string | null | undefined,
  permission: Permission
): boolean {
  if (!isValidRole(role)) {
    return false
  }
  return ROLE_PERMISSIONS[role].includes(permission)
}

/**
 * Throws an authorization error when the role lacks the required permission.
 */
export function assertPermission(
  role: string | null | undefined,
  permission: Permission
): void {
  if (!hasPermission(role, permission)) {
    throw new Error(`Forbidden: missing permission "${permission}"`)
  }
}

/**
 * Returns the default landing route for a given RBAC role.
 */
export function getDefaultRouteForRole(role: string | null | undefined): string {
  if (role === "admin") return "/"
  if (role === "manufacture_admin") return "/manufacturing"
  if (role === "construction_admin" || role === "mason") return "/construction"
  if (
    role === "transport_admin" ||
    role === "driver" ||
    role === "granite_factory"
  ) {
    return "/transport"
  }
  if (role === "dealers_affiliates_admin") return "/settings"
  if (role === "labour_manager") return "/labour-manager/manufacturing"
  if (role === "labour") return "/labour"
  return "/login"
}

/**
 * Checks whether a role is allowed to access a dashboard route.
 */
export function canRoleAccessRoute(
  role: string | null | undefined,
  pathname: string
): boolean {
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/reset-password") ||
    pathname.startsWith("/offline")
  ) {
    return true
  }
  if (!isValidRole(role)) return false
  if (role === "admin") return true

  if (pathname.startsWith("/labour-manager")) {
    return role === "labour_manager"
  }
  if (pathname.startsWith("/labour")) {
    return role === "labour_manager" || role === "labour"
  }
  if (pathname.startsWith("/manufacturing")) {
    return hasPermission(role, "manufacturing:read")
  }
  if (pathname.startsWith("/construction")) {
    return hasPermission(role, "construction:read")
  }
  if (pathname.startsWith("/transport")) {
    return (
      hasPermission(role, "transport:read") ||
      hasPermission(role, "transport:own_loads") ||
      hasPermission(role, "transport:factory_portal")
    )
  }
  if (pathname.startsWith("/profiles")) {
    return hasPermission(role, "users:manage")
  }
  if (pathname.startsWith("/settings")) {
    return hasPermission(role, "settings:read")
  }
  if (pathname === "/") {
    return hasPermission(role, "overview:pnl")
  }
  return false
}
