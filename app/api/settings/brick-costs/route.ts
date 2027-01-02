import { asc, eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import {
  brickDeliveryCosts,
  brickManufacturingCosts,
  labourDayWages,
  transportDriverRates,
  vehicles,
} from "@/db/schema"
import { requireApiAuth } from "@/lib/api-auth"
import { getCached, invalidateCache } from "@/lib/db/cache"
import {
  type BrickCostRecord,
  type LabourDayWageRecord,
  type TransportDriverRateRecord,
  validateCostSettingInput,
} from "@/lib/settings/brick-costs"

function serializeBrickRow(row: {
  id: string
  brickType: string
  workType?: string
  costPerBrick: number
  isActive: boolean
  updatedAt: Date
}): BrickCostRecord {
  return {
    id: row.id,
    brickType: row.brickType,
    ...(row.workType ? { workType: row.workType } : {}),
    costPerBrick: row.costPerBrick,
    isActive: row.isActive,
    updatedAt: row.updatedAt.toISOString(),
  }
}

function serializeWageRow(row: {
  id: string
  labourRole: string
  costPerDay: number
  isActive: boolean
  updatedAt: Date
}): LabourDayWageRecord {
  return {
    id: row.id,
    labourRole: row.labourRole,
    costPerDay: row.costPerDay,
    isActive: row.isActive,
    updatedAt: row.updatedAt.toISOString(),
  }
}

function serializeTransportRateRow(row: {
  id: string
  vehicleType: string
  costPerLoad: number
  isActive: boolean
  updatedAt: Date
}): TransportDriverRateRecord {
  return {
    id: row.id,
    vehicleType: row.vehicleType,
    costPerLoad: row.costPerLoad,
    isActive: row.isActive,
    updatedAt: row.updatedAt.toISOString(),
  }
}

const SETTINGS_CACHE_KEY = "settings:brick-costs"
const SETTINGS_TTL_MS = 5 * 60 * 1000

export async function GET(request: Request) {
  try {
    const authResult = await requireApiAuth(request, [
      "settings:read",
      "manufacturing:read",
      "construction:read",
      "transport:read",
    ])
    if (!authResult.ok) return authResult.response

    const payload = await getCached(SETTINGS_CACHE_KEY, SETTINGS_TTL_MS, async () => {
      const db = getDb()
      const [manufacturing, delivery, dayWages, transportRates, vehicleRows] =
        await Promise.all([
          db
            .select({
              id: brickManufacturingCosts.id,
              brickType: brickManufacturingCosts.brickType,
              costPerBrick: brickManufacturingCosts.costPerBrick,
              isActive: brickManufacturingCosts.isActive,
              updatedAt: brickManufacturingCosts.updatedAt,
            })
            .from(brickManufacturingCosts)
            .orderBy(asc(brickManufacturingCosts.brickType)),
          db
            .select({
              id: brickDeliveryCosts.id,
              brickType: brickDeliveryCosts.brickType,
              workType: brickDeliveryCosts.workType,
              costPerBrick: brickDeliveryCosts.costPerBrick,
              isActive: brickDeliveryCosts.isActive,
              updatedAt: brickDeliveryCosts.updatedAt,
            })
            .from(brickDeliveryCosts)
            .orderBy(
              asc(brickDeliveryCosts.brickType),
              asc(brickDeliveryCosts.workType)
            ),
          db
            .select({
              id: labourDayWages.id,
              labourRole: labourDayWages.labourRole,
              costPerDay: labourDayWages.costPerDay,
              isActive: labourDayWages.isActive,
              updatedAt: labourDayWages.updatedAt,
            })
            .from(labourDayWages)
            .orderBy(asc(labourDayWages.labourRole)),
          db
            .select({
              id: transportDriverRates.id,
              vehicleType: transportDriverRates.vehicleType,
              costPerLoad: transportDriverRates.costPerLoad,
              isActive: transportDriverRates.isActive,
              updatedAt: transportDriverRates.updatedAt,
            })
            .from(transportDriverRates)
            .orderBy(asc(transportDriverRates.vehicleType)),
          db
            .select({
              id: vehicles.id,
              registrationNo: vehicles.registrationNo,
              vehicleType: vehicles.vehicleType,
              isActive: vehicles.isActive,
            })
            .from(vehicles)
            .orderBy(asc(vehicles.vehicleType), asc(vehicles.registrationNo)),
        ])

      return {
        manufacturing: manufacturing.map(serializeBrickRow),
        delivery: delivery.map(serializeBrickRow),
        dayWages: dayWages.map(serializeWageRow),
        transportRates: transportRates.map(serializeTransportRateRow),
        vehicles: vehicleRows,
      }
    })

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "private, max-age=60, stale-while-revalidate=120",
      },
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load cost settings."
    const setupRequired =
      message.includes("TURSO_DATABASE_URL") ||
      message.toLowerCase().includes("no such table")

    return NextResponse.json(
      {
        error: message,
        setupRequired,
        manufacturing: [],
        delivery: [],
        dayWages: [],
        transportRates: [],
        vehicles: [],
      },
      { status: setupRequired ? 503 : 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "settings:write")
    if (!authResult.ok) return authResult.response

    const body = await request.json()
    const parsed = validateCostSettingInput(body)
    if (!parsed.valid) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }

    const db = getDb()
    const now = new Date()
    const id = crypto.randomUUID()

    if (parsed.data.category === "day_wage") {
      const [created] = await db
        .insert(labourDayWages)
        .values({
          id,
          labourRole: parsed.data.label,
          costPerDay: parsed.data.amount,
          isActive: parsed.data.isActive ?? true,
          createdAt: now,
          updatedAt: now,
        })
        .returning()

      invalidateCache("settings:")
      return NextResponse.json(
        { item: serializeWageRow(created) },
        { status: 201 }
      )
    }

    if (parsed.data.category === "transport_rate") {
      const [created] = await db
        .insert(transportDriverRates)
        .values({
          id,
          vehicleType: parsed.data.label,
          costPerLoad: parsed.data.amount,
          isActive: parsed.data.isActive ?? true,
          createdAt: now,
          updatedAt: now,
        })
        .returning()

      invalidateCache("settings:")
      return NextResponse.json(
        { item: serializeTransportRateRow(created) },
        { status: 201 }
      )
    }

    if (parsed.data.category === "delivery") {
      const [created] = await db
        .insert(brickDeliveryCosts)
        .values({
          id,
          brickType: parsed.data.label,
          workType: parsed.data.workType ?? "Ground Floor",
          costPerBrick: parsed.data.amount,
          isActive: parsed.data.isActive ?? true,
          createdAt: now,
          updatedAt: now,
        })
        .returning()

      invalidateCache("settings:")
      return NextResponse.json(
        { item: serializeBrickRow(created) },
        { status: 201 }
      )
    }

    const [created] = await db
      .insert(brickManufacturingCosts)
      .values({
        id,
        brickType: parsed.data.label,
        costPerBrick: parsed.data.amount,
        isActive: parsed.data.isActive ?? true,
        createdAt: now,
        updatedAt: now,
      })
      .returning()

    invalidateCache("settings:")
    return NextResponse.json(
      { item: serializeBrickRow(created) },
      { status: 201 }
    )
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save cost setting."
    const isUniqueConflict = message.toLowerCase().includes("unique")
    return NextResponse.json(
      {
        error: isUniqueConflict
          ? "An entry with this name already exists."
          : message,
      },
      { status: isUniqueConflict ? 409 : 500 }
    )
  }
}

export async function PATCH(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "settings:write")
    if (!authResult.ok) return authResult.response

    const body = (await request.json()) as Record<string, unknown>
    const id = typeof body?.id === "string" ? body.id : ""
    if (!id) {
      return NextResponse.json(
        { error: "Entry id is required for updates." },
        { status: 400 }
      )
    }

    const parsed = validateCostSettingInput(body)
    if (!parsed.valid) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }

    const db = getDb()

    if (parsed.data.category === "day_wage") {
      const [updated] = await db
        .update(labourDayWages)
        .set({
          labourRole: parsed.data.label,
          costPerDay: parsed.data.amount,
          isActive: parsed.data.isActive ?? true,
          updatedAt: new Date(),
        })
        .where(eq(labourDayWages.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json({ error: "Entry not found." }, { status: 404 })
      }

      invalidateCache("settings:")
      return NextResponse.json({ item: serializeWageRow(updated) })
    }

    if (parsed.data.category === "transport_rate") {
      const [updated] = await db
        .update(transportDriverRates)
        .set({
          vehicleType: parsed.data.label,
          costPerLoad: parsed.data.amount,
          isActive: parsed.data.isActive ?? true,
          updatedAt: new Date(),
        })
        .where(eq(transportDriverRates.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json({ error: "Entry not found." }, { status: 404 })
      }

      invalidateCache("settings:")
      return NextResponse.json({ item: serializeTransportRateRow(updated) })
    }

    if (parsed.data.category === "delivery") {
      const [updated] = await db
        .update(brickDeliveryCosts)
        .set({
          brickType: parsed.data.label,
          workType: parsed.data.workType ?? "Ground Floor",
          costPerBrick: parsed.data.amount,
          isActive: parsed.data.isActive ?? true,
          updatedAt: new Date(),
        })
        .where(eq(brickDeliveryCosts.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json({ error: "Entry not found." }, { status: 404 })
      }

      invalidateCache("settings:")
      return NextResponse.json({ item: serializeBrickRow(updated) })
    }

    const [updated] = await db
      .update(brickManufacturingCosts)
      .set({
        brickType: parsed.data.label,
        costPerBrick: parsed.data.amount,
        isActive: parsed.data.isActive ?? true,
        updatedAt: new Date(),
      })
      .where(eq(brickManufacturingCosts.id, id))
      .returning()

    if (!updated) {
      return NextResponse.json({ error: "Entry not found." }, { status: 404 })
    }

    invalidateCache("settings:")
    return NextResponse.json({ item: serializeBrickRow(updated) })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update cost setting."
    const isUniqueConflict = message.toLowerCase().includes("unique")
    return NextResponse.json(
      {
        error: isUniqueConflict
          ? "An entry with this name already exists."
          : message,
      },
      { status: isUniqueConflict ? 409 : 500 }
    )
  }
}

export async function DELETE(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "settings:write")
    if (!authResult.ok) return authResult.response

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    const category = searchParams.get("category")

    if (
      !id ||
      (category !== "manufacturing" &&
        category !== "delivery" &&
        category !== "day_wage" &&
        category !== "transport_rate")
    ) {
      return NextResponse.json(
        { error: "Valid id and category query parameters are required." },
        { status: 400 }
      )
    }

    const db = getDb()
    if (category === "day_wage") {
      await db.delete(labourDayWages).where(eq(labourDayWages.id, id))
    } else if (category === "transport_rate") {
      await db
        .delete(transportDriverRates)
        .where(eq(transportDriverRates.id, id))
    } else {
      const table =
        category === "manufacturing"
          ? brickManufacturingCosts
          : brickDeliveryCosts
      await db.delete(table).where(eq(table.id, id))
    }

    invalidateCache("settings:")
    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete cost setting."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
