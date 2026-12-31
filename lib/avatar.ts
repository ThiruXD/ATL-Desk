export const DICEBEAR_STYLES = [
  { value: "initials", label: "Initials" },
  { value: "thumbs", label: "Thumbs" },
  { value: "avataaars", label: "Avataaars" },
  { value: "avataaars-neutral", label: "Avataaars Neutral" },
  { value: "bottts", label: "Bottts" },
  { value: "bottts-neutral", label: "Bottts Neutral" },
  { value: "adventurer", label: "Adventurer" },
  { value: "adventurer-neutral", label: "Adventurer Neutral" },
  { value: "big-ears", label: "Big Ears" },
  { value: "big-ears-neutral", label: "Big Ears Neutral" },
  { value: "big-smile", label: "Big Smile" },
  { value: "croodles", label: "Croodles" },
  { value: "croodles-neutral", label: "Croodles Neutral" },
  { value: "dylan", label: "Dylan" },
  { value: "fun-emoji", label: "Fun Emoji" },
  { value: "glass", label: "Glass" },
  { value: "icons", label: "Icons" },
  { value: "identicon", label: "Identicon" },
  { value: "lorelei", label: "Lorelei" },
  { value: "lorelei-neutral", label: "Lorelei Neutral" },
  { value: "micah", label: "Micah" },
  { value: "miniavs", label: "Miniavs" },
  { value: "notionists", label: "Notionists" },
  { value: "notionists-neutral", label: "Notionists Neutral" },
  { value: "open-peeps", label: "Open Peeps" },
  { value: "personas", label: "Personas" },
  { value: "pixel-art", label: "Pixel Art" },
  { value: "pixel-art-neutral", label: "Pixel Art Neutral" },
  { value: "rings", label: "Rings" },
  { value: "shapes", label: "Shapes" },
] as const

export const DICEBEAR_VARIANT_SEEDS = [
  "Aarav",
  "Diya",
  "Kabir",
  "Meera",
  "Rohan",
  "Ananya",
  "Vikram",
  "Kavya",
  "Arjun",
  "Nisha",
  "Dev",
  "Priya",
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
