import { createRouteHandler } from "uploadthing/next"

import { ourFileRouter } from "./core"

/**
 * Strips manual `content-length` headers set by @effect/platform so Bun/undici
 * `fetch` does not reject outgoing UploadThing requests with UND_ERR_INVALID_ARG.
 */
const uploadthingFetch: typeof fetch = (input, init) => {
  if (init?.headers) {
    const headers = new Headers(init.headers)
    headers.delete("content-length")
    return fetch(input, { ...init, headers })
  }
  return fetch(input, init)
}

export const { GET, POST } = createRouteHandler({
  router: ourFileRouter,
  config: {
    fetch: uploadthingFetch,
  },
})
