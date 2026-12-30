import { createClient, type Client } from "@libsql/client/web"
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql"

import * as schema from "./schema"

let cachedClient: Client | null = null
let cachedDb: LibSQLDatabase<typeof schema> | null = null

/**
 * Returns a Cloudflare Workers–compatible Turso (libSQL) Drizzle instance.
 * Uses `@libsql/client/web` over HTTP so no native bindings are required.
 */
export function getDb(): LibSQLDatabase<typeof schema> {
  if (cachedDb) return cachedDb

  const url = process.env.TURSO_DATABASE_URL
  if (!url) {
    throw new Error(
      "TURSO_DATABASE_URL is not set. Add it to .env.local or Cloudflare Worker secrets."
    )
  }

  cachedClient = createClient({
    url,
    authToken: process.env.TURSO_AUTH_TOKEN,
  })

  cachedDb = drizzle(cachedClient, { schema })
  return cachedDb
}

export { schema }
