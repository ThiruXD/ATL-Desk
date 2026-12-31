import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"

import { getDb, schema } from "@/db"

let cachedAuth: ReturnType<typeof createAuth> | null = null

function createAuth() {
  return betterAuth({
    database: drizzleAdapter(getDb(), {
      provider: "sqlite",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "labour",
          input: false,
        },
        phone: {
          type: "string",
          required: false,
        },
        linkedEntityId: {
          type: "string",
          required: false,
        },
        isActive: {
          type: "boolean",
          required: false,
          defaultValue: true,
        },
      },
    },
    trustedOrigins: process.env.BETTER_AUTH_URL
      ? [process.env.BETTER_AUTH_URL]
      : undefined,
  })
}

/**
 * Returns the lazy-initialized Better Auth instance backed by Turso + Drizzle.
 */
export function getAuth() {
  if (!cachedAuth) {
    cachedAuth = createAuth()
  }
  return cachedAuth
}
