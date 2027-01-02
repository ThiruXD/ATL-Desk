export const DICEBEAR_STYLES = [
  { value: "initials", label: "Initials" },
  { value: "thumbs", label: "Thumbs" },
  { value: "avataaars", label: "Avataaars" },
  { value: "avataaars-neutral", label: "Avataaars Neutral" },
  { value: "adventurer", label: "Adventurer" },
  { value: "adventurer-neutral", label: "Adventurer Neutral" },
  { value: "bears", label: "Bears" },
  { value: "big-ears", label: "Big Ears" },
  { value: "big-ears-neutral", label: "Big Ears Neutral" },
  { value: "big-smile", label: "Big Smile" },
  { value: "blobs", label: "Blobs" },
  { value: "bottts", label: "Bottts" },
  { value: "bottts-neutral", label: "Bottts Neutral" },
  { value: "cameo", label: "Cameo" },
  { value: "cats", label: "Cats" },
  { value: "clay", label: "Clay" },
  { value: "constellation", label: "Constellation" },
  { value: "critters", label: "Critters" },
  { value: "croodles", label: "Croodles" },
  { value: "croodles-neutral", label: "Croodles Neutral" },
  { value: "cutouts", label: "Cutouts" },
  { value: "disco", label: "Disco" },
  { value: "dogs", label: "Dogs" },
  { value: "dylan", label: "Dylan" },
  { value: "fun-emoji", label: "Fun Emoji" },
  { value: "gaze", label: "Gaze" },
  { value: "gaze-3d", label: "Gaze 3D" },
  { value: "glass", label: "Glass" },
  { value: "glyphs", label: "Glyphs" },
  { value: "icons", label: "Icons" },
  { value: "identicon", label: "Identicon" },
  { value: "initial-face", label: "Initial Face" },
  { value: "jonna", label: "Jonna" },
  { value: "jonna-kids", label: "Jonna Kids" },
  { value: "landscape", label: "Landscape" },
  { value: "line-face", label: "Line Face" },
  { value: "loops", label: "Loops" },
  { value: "lorelei", label: "Lorelei" },
  { value: "lorelei-neutral", label: "Lorelei Neutral" },
  { value: "marbles", label: "Marbles" },
  { value: "micah", label: "Micah" },
  { value: "miniavs", label: "Miniavs" },
  { value: "moods", label: "Moods" },
  { value: "notionists", label: "Notionists" },
  { value: "notionists-neutral", label: "Notionists Neutral" },
  { value: "open-peeps", label: "Open Peeps" },
  { value: "patchwork", label: "Patchwork" },
  { value: "personas", label: "Personas" },
  { value: "pixel-art", label: "Pixel Art" },
  { value: "pixel-art-neutral", label: "Pixel Art Neutral" },
  { value: "pixelbot", label: "Pixelbot" },
  { value: "planets", label: "Planets" },
  { value: "rings", label: "Rings" },
  { value: "shadows", label: "Shadows" },
  { value: "shape-face", label: "Shape Face" },
  { value: "shape-grid", label: "Shape Grid" },
  { value: "shapes", label: "Shapes" },
  { value: "skyline", label: "Skyline" },
  { value: "slice", label: "Slice" },
  { value: "sprouts", label: "Sprouts" },
  { value: "squircles", label: "Squircles" },
  { value: "stack", label: "Stack" },
  { value: "stripes", label: "Stripes" },
  { value: "toon-head", label: "Toon Head" },
  { value: "triangles", label: "Triangles" },
  { value: "voxel-art", label: "Voxel Art" },
  { value: "voxel-bot", label: "Voxel Bot" },
  { value: "waves", label: "Waves" },
  { value: "weave", label: "Weave" },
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
  return `https://api.dicebear.com/11.x/${style}/svg?seed=${encodeURIComponent(safeSeed)}`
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

/**
 * Downloads the user's Super Admin-assigned profile photo to their device.
 * Falls back to opening the image in a new tab if cross-origin fetch is blocked.
 */
export async function downloadProfileImage(
  url: string,
  name?: string | null
): Promise<void> {
  const trimmed = url.trim()
  if (!trimmed) return

  const safeSlug =
    (name ?? "profile")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "profile"

  try {
    const res = await fetch(trimmed)
    if (!res.ok) throw new Error("Failed to fetch image")
    const blob = await res.blob()
    const ext =
      blob.type === "image/png"
        ? "png"
        : blob.type === "image/webp"
          ? "webp"
          : blob.type === "image/svg+xml"
            ? "svg"
            : "jpg"
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = objectUrl
    link.download = `${safeSlug}-photo.${ext}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(objectUrl)
  } catch {
    window.open(trimmed, "_blank", "noopener,noreferrer")
  }
}
