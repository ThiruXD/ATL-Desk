import { eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import { user } from "@/db/schema"
import { getAuth } from "@/lib/auth"
import { invalidateCache } from "@/lib/db/cache"

export async function PATCH(request: Request) {
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    })
    const sessionUser = session?.user as { id?: string } | undefined

    if (!sessionUser?.id) {
      return NextResponse.json(
        { error: "Please sign in to update your avatar." },
        { status: 401 }
      )
    }

    const body = (await request.json()) as Record<string, unknown>
    const rawUrl =
      typeof body?.dicebearUrl === "string" ? body.dicebearUrl.trim() : ""

    if (rawUrl && !rawUrl.startsWith("https://api.dicebear.com/")) {
      return NextResponse.json(
        { error: "Avatar URL must be a valid DiceBear URL." },
        { status: 400 }
      )
    }

    const db = getDb()
    const [updated] = await db
      .update(user)
      .set({
        dicebearUrl: rawUrl || null,
        updatedAt: new Date(),
      })
      .where(eq(user.id, sessionUser.id))
      .returning({
        id: user.id,
        dicebearUrl: user.dicebearUrl,
      })

    if (!updated) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 })
    }

    invalidateCache("profiles:")
    invalidateCache("labour-portal:")
    invalidateCache("mfg:")

    return NextResponse.json({ profile: updated })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update avatar."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
