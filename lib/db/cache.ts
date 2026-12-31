interface CacheEntry<T> {
  value: T
  expiresAt: number
}

const isolateCache = new Map<string, CacheEntry<unknown>>()

/**
 * Lightweight per-Worker-isolate TTL cache for low-churn Turso reads.
 * Pair with `invalidateCache(prefix)` on POST/PATCH/DELETE mutations to
 * eliminate redundant Turso row reads without serving stale writes.
 */
export async function getCached<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const now = Date.now()
  const existing = isolateCache.get(key)
  if (existing && existing.expiresAt > now) {
    return existing.value as T
  }

  const value = await loader()
  isolateCache.set(key, { value, expiresAt: now + ttlMs })
  return value
}

/**
 * Invalidates all cached entries whose key starts with `prefix`.
 */
export function invalidateCache(prefix: string): void {
  for (const key of isolateCache.keys()) {
    if (key.startsWith(prefix)) {
      isolateCache.delete(key)
    }
  }
}
