import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"

import { getDb, schema } from "@/db"
import { sendPasswordResetEmail } from "@/lib/email/resend"

let cachedAuth: ReturnType<typeof createAuth> | null = null

function createAuth() {
  return betterAuth({
    database: drizzleAdapter(getDb(), {
      provider: "sqlite",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      resetPasswordTokenExpiresIn: 3600,
      async sendResetPassword({ user, url }) {
        await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          resetUrl: url,
        })
      },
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
        dicebearUrl: {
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
    trustedOrigins: [
      ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
      "http://localhost:3000",
      "https://*.pinggy.link",
      "https://*.pinggy.io",
      "https://*.pinggy.online",
      "https://*.free.pinggy.link",
      "https://*.free.pinggy.net",
      "https://*.pinggy.net",
      "https://*.pinggy-free.link",
      "https://*.run.pinggy-free.link",
    ],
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
