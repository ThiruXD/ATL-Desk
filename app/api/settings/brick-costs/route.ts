import { asc, eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import { brickDeliveryCosts, brickManufacturingCosts } from "@/db/schema"
import {
  type BrickCostCategory,
  type BrickCostRecord,
  validateBrickCostInput,
} from "@/lib/settings/brick-costs"

function getTable(category: BrickCostCategory) {
  return category === "manufacturing"
    ? brickManufacturingCosts
    : brickDeliveryCosts
}

function serializeRow(row: {
  id: string
  brickType: string
  costPerBrick: number
  isActive: boolean
  updatedAt: Date
}): BrickCostRecord {
  return {
    id: row.id,
    brickType: row.brickType,
    costPerBrick: row.costPerBrick,
    isActive: row.isActive,
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function GET() {
  try {
    const db = getDb()
    const [manufacturing, delivery] = await Promise.all([
      db
        .select()
        .from(brickManufacturingCosts)
        .orderBy(asc(brickManufacturingCosts.brickType)),
      db
        .select()
        .from(brickDeliveryCosts)
        .orderBy(asc(brickDeliveryCosts.brickType)),
    ])

    return NextResponse.json({
      manufacturing: manufacturing.map(serializeRow),
      delivery: delivery.map(serializeRow),
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load brick costs."
    const setupRequired = message.includes("TURSO_DATABASE_URL")

    return NextResponse.json(
      {
        error: message,
        setupRequired,
        manufacturing: [],
        delivery: [],
      },
      { status: setupRequired ? 503 : 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = validateBrickCostInput(body)
    if (!parsed.valid) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }

    const db = getDb()
    const table = getTable(parsed.data.category)
    const now = new Date()
    const id = crypto.randomUUID()

    const [created] = await db
      .insert(table)
      .values({
        id,
        brickType: parsed.data.brickType,
        costPerBrick: parsed.data.costPerBrick,
        isActive: parsed.data.isActive ?? true,
        createdAt: now,
        updatedAt: now,
      })
      .returning()

    return NextResponse.json({ item: serializeRow(created) }, { status: 201 })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save brick cost."
    const isUniqueConflict = message.toLowerCase().includes("unique")
    return NextResponse.json(
      {
        error: isUniqueConflict
          ? "A cost entry for this brick type already exists."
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
        { error: "Entry id is required for updates." },
        { status: 400 }
      )
    }

    const parsed = validateBrickCostInput(body)
    if (!parsed.valid) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }

    const db = getDb()
    const table = getTable(parsed.data.category)

    const [updated] = await db
      .update(table)
      .set({
        brickType: parsed.data.brickType,
        costPerBrick: parsed.data.costPerBrick,
        isActive: parsed.data.isActive ?? true,
        updatedAt: new Date(),
      })
      .where(eq(table.id, id))
      .returning()

    if (!updated) {
      return NextResponse.json({ error: "Entry not found." }, { status: 404 })
    }

    return NextResponse.json({ item: serializeRow(updated) })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update brick cost."
    const isUniqueConflict = message.toLowerCase().includes("unique")
    return NextResponse.json(
      {
        error: isUniqueConflict
          ? "A cost entry for this brick type already exists."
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
    const category = searchParams.get("category")

    if (!id || (category !== "manufacturing" && category !== "delivery")) {
      return NextResponse.json(
        { error: "Valid id and category query parameters are required." },
        { status: 400 }
      )
    }

    const db = getDb()
    const table = getTable(category)
    await db.delete(table).where(eq(table.id, id))

    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete brick cost."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
