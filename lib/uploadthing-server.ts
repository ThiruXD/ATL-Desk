import { UTApi } from "uploadthing/server"

const uploadthingFetch: typeof fetch = (input, init) => {
  if (init?.headers) {
    const headers = new Headers(init.headers)
    headers.delete("content-length")
    return fetch(input, { ...init, headers })
  }
  return fetch(input, init)
}

/**
 * Extracts the UploadThing file key from a `ufs.sh/f/...` or `utfs.io/f/...` URL.
 */
export function extractUploadThingFileKey(
  url: string | null | undefined
): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (
    !trimmed.includes(".ufs.sh/f/") &&
    !trimmed.includes("utfs.io/f/") &&
    !trimmed.includes("uploadthing.com/f/")
  ) {
    return null
  }
  const idx = trimmed.indexOf("/f/")
  if (idx === -1) return null
  const key = trimmed.slice(idx + 3).split(/[?#]/)[0]?.trim()
  return key || null
}

/**
 * Deletes an UploadThing file by URL so unused profile photos do not consume free-tier quota.
 */
export async function deleteUploadThingFileByUrl(
  url: string | null | undefined
): Promise<void> {
  const fileKey = extractUploadThingFileKey(url)
  if (!fileKey) return

  try {
    const utapi = new UTApi({ fetch: uploadthingFetch })
    await utapi.deleteFiles(fileKey)
  } catch {
    // Do not block profile update/deletion if remote storage cleanup fails
  }
}
