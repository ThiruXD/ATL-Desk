export type UserRole = "admin" | "manager" | "field_user"

export type Permission =
  | "projects:read"
  | "projects:write"
  | "entries:read"
  | "entries:write"
  | "exports:run"
  | "archives:purge"
  | "users:manage"

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  admin: [
    "projects:read",
    "projects:write",
    "entries:read",
    "entries:write",
    "exports:run",
    "archives:purge",
    "users:manage",
  ],
  manager: [
    "projects:read",
    "projects:write",
    "entries:read",
    "entries:write",
    "exports:run",
  ],
  field_user: ["projects:read", "entries:read", "entries:write"],
}

/**
 * Checks whether a given RBAC role grants the requested permission.
 */
export function hasPermission(
  role: string | null | undefined,
  permission: Permission
): boolean {
  if (!role || !(role in ROLE_PERMISSIONS)) {
    return false
  }
  return ROLE_PERMISSIONS[role as UserRole].includes(permission)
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
