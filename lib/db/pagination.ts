export const DEFAULT_PAGE_SIZE = 50
export const MAX_PAGE_SIZE = 100

export interface PaginationParams {
  limit: number
  offset: number
}

/**
 * Parses bounded pagination parameters from a request URL so Turso queries
 * never perform unbounded row reads.
 */
export function parsePagination(requestUrl: string): PaginationParams {
  const { searchParams } = new URL(requestUrl)
  const rawLimit = Number(searchParams.get("limit") ?? DEFAULT_PAGE_SIZE)
  const rawOffset = Number(searchParams.get("offset") ?? 0)

  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.trunc(rawLimit), 1), MAX_PAGE_SIZE)
    : DEFAULT_PAGE_SIZE

  const offset = Number.isFinite(rawOffset)
    ? Math.max(Math.trunc(rawOffset), 0)
    : 0

  return { limit, offset }
}
