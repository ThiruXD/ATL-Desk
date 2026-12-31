import { createUploadthing, type FileRouter } from "uploadthing/next"
import { UploadThingError } from "uploadthing/server"

import { getAuth } from "@/lib/auth"

const f = createUploadthing()

export const ourFileRouter = {
  profileAvatar: f({
    image: {
      maxFileSize: "2MB",
      maxFileCount: 1,
    },
  })
    .middleware(async ({ req }) => {
      const session = await getAuth().api.getSession({
        headers: req.headers,
      })
      const sessionUser = session?.user as
        | { id?: string; role?: string }
        | undefined

      if (!sessionUser?.id || sessionUser.role !== "admin") {
        throw new UploadThingError(
          "Only Super Admin can upload or edit profile avatars."
        )
      }

      return { userId: sessionUser.id }
    })
    .onUploadComplete(async ({ file }) => {
      return { url: file.ufsUrl }
    }),
} satisfies FileRouter

export type OurFileRouter = typeof ourFileRouter
