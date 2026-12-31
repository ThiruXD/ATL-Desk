export { cn } from "cn"

/**
 * Formats a YYYY-MM-DD (or ISO) date string as DD/MM/YYYY for UI & exports.
 */
export function formatDisplayDate(value: string | null | undefined): string {
  if (!value) return "—"
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim())
  if (!match) return value
  return `${match[3]}/${match[2]}/${match[1]}`
}
