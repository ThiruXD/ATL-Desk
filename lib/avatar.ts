export const DICEBEAR_STYLES = [
  { value: "initials", label: "Initials" },
  { value: "thumbs", label: "Thumbs" },
  { value: "avataaars", label: "Avataaars" },
  { value: "bottts-neutral", label: "Bottts" },
  { value: "adventurer", label: "Adventurer" },
  { value: "big-smile", label: "Big Smile" },
  { value: "fun-emoji", label: "Fun Emoji" },
  { value: "lorelei", label: "Lorelei" },
  { value: "micah", label: "Micah" },
  { value: "notionists", label: "Notionists" },
  { value: "open-peeps", label: "Open Peeps" },
  { value: "personas", label: "Personas" },
  { value: "pixel-art", label: "Pixel Art" },
  { value: "shapes", label: "Shapes" },
] as const

export type DiceBearStyle = (typeof DICEBEAR_STYLES)[number]["value"]

/**
 * Generates a deterministic DiceBear SVG avatar URL for a given seed and style.
 */
export function getDiceBearAvatarUrl(
  seed: string,
  style: DiceBearStyle = "initials"
): string {
  const safeSeed = seed.trim() || "ATL"
  return `https://api.dicebear.com/9.x/${style}/svg?seed=${encodeURIComponent(safeSeed)}`
}

/**
 * Returns true when the URL is a DiceBear generated avatar.
 */
export function isDiceBearUrl(url: string | null | undefined): boolean {
  return Boolean(url?.trim().startsWith("https://api.dicebear.com/"))
}

/**
 * Returns the stored UploadThing / custom avatar URL if present, otherwise falls back to DiceBear.
 */
export function resolveProfileAvatar(
  image: string | null | undefined,
  seed: string,
  fallbackStyle: DiceBearStyle = "initials"
): string {
  const trimmed = image?.trim()
  if (trimmed) return trimmed
  return getDiceBearAvatarUrl(seed, fallbackStyle)
}
