import { isValidRole, type UserRole } from "@/lib/rbac"

export interface ProfileRecord {
  id: string
  name: string
  email: string
  image: string | null
  dicebearUrl: string | null
  phone: string | null
  role: UserRole
  linkedEntityId: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface ProfileInput {
  name: string
  email: string
  image: string | null
  dicebearUrl: string | null
  phone: string | null
  role: UserRole
  linkedEntityId: string | null
  isActive: boolean
}

export function validateProfileInput(
  payload: unknown,
  options?: { requireEmail?: boolean }
):
  | {
      valid: true
      data: ProfileInput
    }
  | {
      valid: false
      error: string
    } {
  if (!payload || typeof payload !== "object") {
    return { valid: false, error: "Invalid request payload." }
  }

  const record = payload as Record<string, unknown>
  const name = typeof record.name === "string" ? record.name.trim() : ""
  if (!name) {
    return { valid: false, error: "Full name is required." }
  }

  const email =
    typeof record.email === "string" ? record.email.trim().toLowerCase() : ""
  if (options?.requireEmail !== false && (!email || !email.includes("@"))) {
    return { valid: false, error: "A valid email address is required." }
  }

  const role = typeof record.role === "string" ? record.role : ""
  if (!isValidRole(role)) {
    return { valid: false, error: "Selected RBAC role is invalid." }
  }

  const image =
    typeof record.image === "string" && record.image.trim()
      ? record.image.trim()
      : null

  const dicebearUrl =
    typeof record.dicebearUrl === "string" && record.dicebearUrl.trim()
      ? record.dicebearUrl.trim()
      : null

  const phone =
    typeof record.phone === "string" && record.phone.trim()
      ? record.phone.trim()
      : null

  const linkedEntityId =
    typeof record.linkedEntityId === "string" && record.linkedEntityId.trim()
      ? record.linkedEntityId.trim()
      : null

  const isActive =
    typeof record.isActive === "boolean" ? record.isActive : true

  return {
    valid: true,
    data: {
      name,
      email,
      image,
      dicebearUrl,
      phone,
      role,
      linkedEntityId,
      isActive,
    },
  }
}
