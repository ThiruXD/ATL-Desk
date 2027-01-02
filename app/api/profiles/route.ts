import { and, desc, eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import { drivers, graniteFactories, user } from "@/db/schema"
import { getAuth } from "@/lib/auth"
import { getCached, invalidateCache } from "@/lib/db/cache"
import { parsePagination } from "@/lib/db/pagination"
import { type ProfileRecord, validateProfileInput } from "@/lib/profiles"
import { isValidRole } from "@/lib/rbac"
import { deleteUploadThingFileByUrl } from "@/lib/uploadthing-server"

function serializeUserRow(row: {
  id: string
  name: string
  email: string
  image: string | null
  dicebearUrl: string | null
  phone: string | null
  address: string | null
  joinedDate: string | null
  aadharNumber: string | null
  labourManagerId: string | null
  role: string
  linkedEntityId: string | null
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}): ProfileRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    image: row.image,
    dicebearUrl: row.dicebearUrl,
    phone: row.phone,
    address: row.address,
    joinedDate: row.joinedDate,
    aadharNumber: row.aadharNumber,
    labourManagerId: row.labourManagerId,
    role: isValidRole(row.role) ? row.role : "labour",
    linkedEntityId: row.linkedEntityId,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

const PROFILES_TTL_MS = 60 * 1000 // 1 minute

export async function GET(request: Request) {
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    })
    const sessionUser = session?.user as
      | { id?: string; role?: string }
      | undefined
    const isLabourManager = sessionUser?.role === "labour_manager"

    const { limit, offset } = parsePagination(request.url)
    const { searchParams } = new URL(request.url)
    const roleParam = searchParams.get("role")
    const compact = searchParams.get("compact") === "1"
    const validRole = isValidRole(roleParam) ? roleParam : null
    const managerScope = isLabourManager && sessionUser?.id ? sessionUser.id : "all"
    const cacheKey = `profiles:${managerScope}:${validRole ?? "all"}:${compact ? "compact" : "full"}:${limit}:${offset}`

    const payload = await getCached(cacheKey, PROFILES_TTL_MS, async () => {
      const db = getDb()

      if (compact) {
        const whereClause =
          isLabourManager && sessionUser?.id
            ? and(
                eq(user.role, "labour"),
                eq(user.labourManagerId, sessionUser.id),
                eq(user.isActive, true)
              )
            : validRole
              ? and(eq(user.role, validRole), eq(user.isActive, true))
              : eq(user.isActive, true)

        const rows = await db
          .select({
            id: user.id,
            name: user.name,
            email: user.email,
            image: user.image,
            dicebearUrl: user.dicebearUrl,
            role: user.role,
          })
          .from(user)
          .where(whereClause)
          .orderBy(desc(user.createdAt))
          .limit(limit)
          .offset(offset)

        return { profiles: rows, pagination: { limit, offset } }
      }

      const baseQuery = db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          dicebearUrl: user.dicebearUrl,
          phone: user.phone,
          address: user.address,
          joinedDate: user.joinedDate,
          aadharNumber: user.aadharNumber,
          labourManagerId: user.labourManagerId,
          role: user.role,
          linkedEntityId: user.linkedEntityId,
          isActive: user.isActive,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        })
        .from(user)

      const rows =
        isLabourManager && sessionUser?.id
          ? await baseQuery
              .where(
                and(
                  eq(user.role, "labour"),
                  eq(user.labourManagerId, sessionUser.id)
                )
              )
              .orderBy(desc(user.createdAt))
              .limit(limit)
              .offset(offset)
          : validRole
            ? await baseQuery
                .where(eq(user.role, validRole))
                .orderBy(desc(user.createdAt))
                .limit(limit)
                .offset(offset)
            : await baseQuery
                .orderBy(desc(user.createdAt))
                .limit(limit)
                .offset(offset)

      return {
        profiles: rows.map(serializeUserRow),
        pagination: { limit, offset },
      }
    })

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "private, max-age=15, stale-while-revalidate=30",
      },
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
    const actorSession = await getAuth().api.getSession({
      headers: request.headers,
    })
    const actorRole = (actorSession?.user as { role?: string } | undefined)?.role
    if (actorRole === "labour_manager" || actorRole === "labour") {
      return NextResponse.json(
        { error: "You do not have permission to manage user profiles." },
        { status: 403 }
      )
    }

    const body = await request.json()
    const parsed = validateProfileInput(body, { requireEmail: true })
    if (!parsed.valid) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }

    if (
      parsed.data.image &&
      !parsed.data.image.startsWith("https://api.dicebear.com/")
    ) {
      const session = await getAuth().api.getSession({
        headers: request.headers,
      })
      const sessionRole = (session?.user as { role?: string } | undefined)?.role
      if (sessionRole !== "admin") {
        return NextResponse.json(
          { error: "Only Super Admin can upload real profile photos." },
          { status: 403 }
        )
      }
    }

    const db = getDb()
    const now = new Date()

    const [created] = await db
      .insert(user)
      .values({
        id: crypto.randomUUID(),
        name: parsed.data.name,
        email: parsed.data.email,
        image: parsed.data.image,
        dicebearUrl: parsed.data.dicebearUrl,
        phone: parsed.data.phone,
        address: parsed.data.address,
        joinedDate: parsed.data.joinedDate,
        aadharNumber: parsed.data.aadharNumber,
        labourManagerId: parsed.data.labourManagerId,
        role: parsed.data.role,
        linkedEntityId: parsed.data.linkedEntityId,
        isActive: parsed.data.isActive,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      })
      .returning()

    if (parsed.data.role === "driver") {
      await db
        .insert(drivers)
        .values({
          id: created.id,
          name: created.name,
          phone: created.phone,
          isActive: created.isActive,
          createdAt: now,
        })
        .onConflictDoNothing()
      invalidateCache("transport:")
    } else if (parsed.data.role === "granite_factory") {
      await db
        .insert(graniteFactories)
        .values({
          id: created.id,
          name: created.name,
          phone: created.phone,
          isActive: created.isActive,
          createdAt: now,
        })
        .onConflictDoNothing()
      invalidateCache("transport:")
    }

    invalidateCache("profiles:")
    invalidateCache("mfg:")
    invalidateCache("labour-portal:")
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
    const actorSession = await getAuth().api.getSession({
      headers: request.headers,
    })
    const actorRole = (actorSession?.user as { role?: string } | undefined)?.role
    if (actorRole === "labour_manager" || actorRole === "labour") {
      return NextResponse.json(
        { error: "You do not have permission to modify user profiles." },
        { status: 403 }
      )
    }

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
    const [existing] = await db
      .select({ id: user.id, image: user.image })
      .from(user)
      .where(eq(user.id, id))
      .limit(1)

    if (!existing) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 })
    }

    if (
      parsed.data.image !== existing.image &&
      parsed.data.image &&
      !parsed.data.image.startsWith("https://api.dicebear.com/")
    ) {
      const session = await getAuth().api.getSession({
        headers: request.headers,
      })
      const sessionRole = (session?.user as { role?: string } | undefined)?.role
      if (sessionRole !== "admin") {
        return NextResponse.json(
          { error: "Only Super Admin can upload or edit real profile photos." },
          { status: 403 }
        )
      }
    }

    const [updated] = await db
      .update(user)
      .set({
        name: parsed.data.name,
        email: parsed.data.email,
        image: parsed.data.image,
        dicebearUrl: parsed.data.dicebearUrl,
        phone: parsed.data.phone,
        address: parsed.data.address,
        joinedDate: parsed.data.joinedDate,
        aadharNumber: parsed.data.aadharNumber,
        labourManagerId: parsed.data.labourManagerId,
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

    if (existing.image && parsed.data.image !== existing.image) {
      await deleteUploadThingFileByUrl(existing.image)
    }

    if (updated.role === "driver") {
      await db
        .insert(drivers)
        .values({
          id: updated.id,
          name: updated.name,
          phone: updated.phone,
          isActive: updated.isActive,
          createdAt: new Date(),
        })
        .onConflictDoUpdate({
          target: drivers.id,
          set: {
            name: updated.name,
            phone: updated.phone,
            isActive: updated.isActive,
          },
        })
      invalidateCache("transport:")
    } else if (updated.role === "granite_factory") {
      await db
        .insert(graniteFactories)
        .values({
          id: updated.id,
          name: updated.name,
          phone: updated.phone,
          isActive: updated.isActive,
          createdAt: new Date(),
        })
        .onConflictDoUpdate({
          target: graniteFactories.id,
          set: {
            name: updated.name,
            phone: updated.phone,
            isActive: updated.isActive,
          },
        })
      invalidateCache("transport:")
    }

    invalidateCache("profiles:")
    invalidateCache("mfg:")
    invalidateCache("labour-portal:")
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
    const actorSession = await getAuth().api.getSession({
      headers: request.headers,
    })
    const actorRole = (actorSession?.user as { role?: string } | undefined)?.role
    if (actorRole === "labour_manager" || actorRole === "labour") {
      return NextResponse.json(
        { error: "You do not have permission to delete user profiles." },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    if (!id) {
      return NextResponse.json(
        { error: "Profile id query parameter is required." },
        { status: 400 }
      )
    }

    const db = getDb()
    const [existing] = await db
      .select({ id: user.id, image: user.image })
      .from(user)
      .where(eq(user.id, id))
      .limit(1)

    await db.delete(user).where(eq(user.id, id))

    if (existing?.image) {
      await deleteUploadThingFileByUrl(existing.image)
    }

    invalidateCache("profiles:")
    invalidateCache("mfg:")
    invalidateCache("labour-portal:")
    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete profile."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
