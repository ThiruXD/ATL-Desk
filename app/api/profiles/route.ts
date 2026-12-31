import { desc, eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import { user } from "@/db/schema"
import { type ProfileRecord, validateProfileInput } from "@/lib/profiles"
import { isValidRole } from "@/lib/rbac"

function serializeUserRow(row: typeof user.$inferSelect): ProfileRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: isValidRole(row.role) ? row.role : "labour",
    linkedEntityId: row.linkedEntityId,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function GET() {
  try {
    const db = getDb()
    const rows = await db.select().from(user).orderBy(desc(user.createdAt))

    return NextResponse.json({
      profiles: rows.map(serializeUserRow),
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load profiles."
    const setupRequired =
      message.includes("TURSO_DATABASE_URL") ||
      message.toLowerCase().includes("no such table")

    return NextResponse.json(
      {
        error: message,
        setupRequired,
        profiles: [],
      },
      { status: setupRequired ? 503 : 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = validateProfileInput(body, { requireEmail: true })
    if (!parsed.valid) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }

    const db = getDb()
    const now = new Date()

    const [created] = await db
      .insert(user)
      .values({
        id: crypto.randomUUID(),
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        role: parsed.data.role,
        linkedEntityId: parsed.data.linkedEntityId,
        isActive: parsed.data.isActive,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      })
      .returning()

    return NextResponse.json(
      { profile: serializeUserRow(created) },
      { status: 201 }
    )
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create profile."
    const isUniqueConflict = message.toLowerCase().includes("unique")

    return NextResponse.json(
      {
        error: isUniqueConflict
          ? "A profile with this email address already exists."
          : message,
      },
      { status: isUniqueConflict ? 409 : 500 }
    )
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>
    const id = typeof body?.id === "string" ? body.id : ""
    if (!id) {
      return NextResponse.json(
        { error: "Profile id is required." },
        { status: 400 }
      )
    }

    const parsed = validateProfileInput(body, { requireEmail: true })
    if (!parsed.valid) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }

    const db = getDb()
    const [updated] = await db
      .update(user)
      .set({
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        role: parsed.data.role,
        linkedEntityId: parsed.data.linkedEntityId,
        isActive: parsed.data.isActive,
        updatedAt: new Date(),
      })
      .where(eq(user.id, id))
      .returning()

    if (!updated) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 })
    }

    return NextResponse.json({ profile: serializeUserRow(updated) })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update profile."
    const isUniqueConflict = message.toLowerCase().includes("unique")

    return NextResponse.json(
      {
        error: isUniqueConflict
          ? "A profile with this email address already exists."
          : message,
      },
      { status: isUniqueConflict ? 409 : 500 }
    )
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    if (!id) {
      return NextResponse.json(
        { error: "Profile id query parameter is required." },
        { status: 400 }
      )
    }

    const db = getDb()
    await db.delete(user).where(eq(user.id, id))

    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete profile."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
