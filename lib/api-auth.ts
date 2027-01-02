import { NextResponse } from "next/server"

import { getAuth } from "@/lib/auth"
import { hasPermission, type Permission } from "@/lib/rbac"

export interface ApiSessionUser {
  id: string
  role: string
  email?: string
  name?: string
}

/**
 * Verifies that the request has an active authenticated Better Auth session
 * and, when specified, at least one of the required RBAC permissions.
 */
export async function requireApiAuth(
  request: Request,
  requiredPermissions?: Permission | readonly Permission[]
): Promise<
  | { ok: true; user: ApiSessionUser }
  | { ok: false; response: NextResponse }
> {
  const session = await getAuth().api.getSession({
    headers: request.headers,
  })
  const rawUser = session?.user as
    | {
        id?: string
        role?: string
        email?: string
        name?: string
        isActive?: boolean
      }
    | undefined

  if (!rawUser?.id) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized: please sign in." },
        { status: 401 }
      ),
    }
  }

  if (rawUser.isActive === false) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: your account is inactive." },
        { status: 403 }
      ),
    }
  }

  const role = rawUser.role ?? "labour"
  if (requiredPermissions) {
    const perms = Array.isArray(requiredPermissions)
      ? requiredPermissions
      : [requiredPermissions]
    const allowed = perms.some((p) => hasPermission(role, p))
    if (!allowed) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Forbidden: you do not have permission for this action." },
          { status: 403 }
        ),
      }
    }
  }

  return {
    ok: true,
    user: {
      id: rawUser.id,
      role,
      email: rawUser.email,
      name: rawUser.name,
    },
  }
}
