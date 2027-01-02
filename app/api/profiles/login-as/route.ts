import { eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import { session as sessionTable, user } from "@/db/schema"
import { getAuth } from "@/lib/auth"
import { getDefaultRouteForRole } from "@/lib/rbac"

export async function POST(request: Request) {
  try {
    const activeSession = await getAuth().api.getSession({
      headers: request.headers,
    })
    const actor = activeSession?.user as
      | { id?: string; role?: string }
      | undefined
    const sessionId = activeSession?.session?.id

    if (!actor?.id || !sessionId || actor.role !== "admin") {
      return NextResponse.json(
        { error: "Only Super Admin can log in as another user." },
        { status: 403 }
      )
    }

    const body = (await request.json()) as Record<string, unknown>
    const targetUserId =
      typeof body?.userId === "string" ? body.userId.trim() : ""
    if (!targetUserId) {
      return NextResponse.json(
        { error: "userId is required." },
        { status: 400 }
      )
    }

    const db = getDb()
    const [targetUser] = await db
      .select({
        id: user.id,
        role: user.role,
        isActive: user.isActive,
      })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1)

    if (!targetUser) {
      return NextResponse.json(
        { error: "Target user not found." },
        { status: 404 }
      )
    }

    if (!targetUser.isActive) {
      return NextResponse.json(
        { error: "Cannot log in as an inactive user." },
        { status: 400 }
      )
    }

    await db
      .update(sessionTable)
      .set({
        userId: targetUser.id,
        updatedAt: new Date(),
      })
      .where(eq(sessionTable.id, sessionId))

    return NextResponse.json({
      ok: true,
      redirectTo: getDefaultRouteForRole(targetUser.role),
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to switch user session."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
