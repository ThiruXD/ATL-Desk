import { and, desc, eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import {
  constructionProjects,
  drivers,
  manufacturingDeliveries,
  manufacturingLabourWorks,
  manufacturingTokens,
  transportDriverRates,
  transportLoads,
  user,
  vehicles,
} from "@/db/schema"
import { getAuth } from "@/lib/auth"
import { requireApiAuth } from "@/lib/api-auth"
import { getCached, invalidateCache } from "@/lib/db/cache"
import { parsePagination } from "@/lib/db/pagination"
import { hasPermission } from "@/lib/rbac"

const MFG_TTL_MS = 60 * 1000

async function requireManufacturingWrite(request: Request) {
  const session = await getAuth().api.getSession({
    headers: request.headers,
  })
  const sessionUser = session?.user as
    | { id?: string; role?: string }
    | undefined
  if (!sessionUser?.id || !hasPermission(sessionUser.role, "manufacturing:write")) {
    return NextResponse.json(
      { error: "Forbidden: read-only access for your role." },
      { status: 403 }
    )
  }
  return null
}

function hasAssignedLabour(
  csv: string | null | undefined,
  assignedNames: Set<string>
): boolean {
  if (!csv || assignedNames.size === 0) return false
  return csv
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .some((name) => assignedNames.has(name))
}

export async function GET(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "manufacturing:read")
    if (!authResult.ok) return authResult.response

    const sessionUser = authResult.user
    const isLabourManager = sessionUser.role === "labour_manager"
    const managerId = isLabourManager ? sessionUser.id : null

    const { limit, offset } = parsePagination(request.url)
    const { searchParams } = new URL(request.url)
    const kindParam = searchParams.get("kind")
    const kind =
      kindParam === "token" ||
      kindParam === "delivery" ||
      kindParam === "labour_work"
        ? kindParam
        : "all"
    const cacheKey = `mfg:${managerId ?? "all"}:${kind}:${limit}:${offset}`

    const payload = await getCached(cacheKey, MFG_TTL_MS, async () => {
      const db = getDb()
      const [tokens, deliveries, labourWorks] = await Promise.all([
        kind === "all" || kind === "token"
          ? db
              .select({
                id: manufacturingTokens.id,
                workDate: manufacturingTokens.workDate,
                shift: manufacturingTokens.shift,
                brickType: manufacturingTokens.brickType,
                quantity: manufacturingTokens.quantity,
                ratePerBrick: manufacturingTokens.ratePerBrick,
                totalAmount: manufacturingTokens.totalAmount,
                cementBagsUsed: manufacturingTokens.cementBagsUsed,
                labours: manufacturingTokens.labours,
                notes: manufacturingTokens.notes,
              })
              .from(manufacturingTokens)
              .orderBy(desc(manufacturingTokens.workDate), desc(manufacturingTokens.createdAt))
              .limit(limit)
              .offset(offset)
          : Promise.resolve([]),
        kind === "all" || kind === "delivery"
          ? db
              .select({
                id: manufacturingDeliveries.id,
                deliveryDate: manufacturingDeliveries.deliveryDate,
                destination: manufacturingDeliveries.destination,
                brickType: manufacturingDeliveries.brickType,
                deliveryWork: manufacturingDeliveries.deliveryWork,
                quantity: manufacturingDeliveries.quantity,
                ratePerBrick: manufacturingDeliveries.ratePerBrick,
                totalAmount: manufacturingDeliveries.totalAmount,
                driver: manufacturingDeliveries.driver,
                vehicle: manufacturingDeliveries.vehicle,
                labours: manufacturingDeliveries.labours,
                notes: manufacturingDeliveries.notes,
              })
              .from(manufacturingDeliveries)
              .orderBy(desc(manufacturingDeliveries.deliveryDate), desc(manufacturingDeliveries.createdAt))
              .limit(limit)
              .offset(offset)
          : Promise.resolve([]),
        kind === "all" || kind === "labour_work"
          ? db
              .select({
                id: manufacturingLabourWorks.id,
                workDate: manufacturingLabourWorks.workDate,
                workerName: manufacturingLabourWorks.workerName,
                project: manufacturingLabourWorks.project,
                labourRole: manufacturingLabourWorks.labourRole,
                daysWorked: manufacturingLabourWorks.daysWorked,
                ratePerDay: manufacturingLabourWorks.ratePerDay,
                totalAmount: manufacturingLabourWorks.totalAmount,
                notes: manufacturingLabourWorks.notes,
              })
              .from(manufacturingLabourWorks)
              .orderBy(desc(manufacturingLabourWorks.workDate), desc(manufacturingLabourWorks.createdAt))
              .limit(limit)
              .offset(offset)
          : Promise.resolve([]),
      ])

      if (managerId) {
        const assignedLabours = await db
          .select({ name: user.name })
          .from(user)
          .where(
            and(eq(user.role, "labour"), eq(user.labourManagerId, managerId))
          )
        const assignedNames = new Set(
          assignedLabours.map((l) => l.name.trim().toLowerCase())
        )
        return {
          tokens: tokens.filter((t) =>
            hasAssignedLabour(t.labours, assignedNames)
          ),
          deliveries: deliveries.filter((d) =>
            hasAssignedLabour(d.labours, assignedNames)
          ),
          labourWorks: labourWorks.filter((w) =>
            hasAssignedLabour(w.workerName, assignedNames)
          ),
          pagination: { limit, offset },
        }
      }

      return { tokens, deliveries, labourWorks, pagination: { limit, offset } }
    })

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "private, max-age=15, stale-while-revalidate=30",
      },
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load manufacturing data."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const forbidden = await requireManufacturingWrite(request)
    if (forbidden) return forbidden

    const body = (await request.json()) as Record<string, unknown>
    const kind = body?.kind
    const db = getDb()
    const id = crypto.randomUUID()
    const now = new Date()

    if (kind === "token") {
      const workDate = String(body.workDate ?? "").trim()
      const shift = String(body.shift ?? "Day").trim() || "Day"
      const brickType = String(body.brickType ?? "").trim()
      const quantity = Number(body.quantity)
      const ratePerBrick = Number(body.ratePerBrick)
      const cementBagsUsed = Math.max(
        0,
        Math.trunc(Number(body.cementBagsUsed ?? 0) || 0)
      )
      const labours = Array.isArray(body.labours)
        ? body.labours.map((l) => String(l).trim()).filter(Boolean).join(", ")
        : body.labours
          ? String(body.labours).trim()
          : null
      const notes = body.notes ? String(body.notes).trim() : null

      if (
        !workDate ||
        !brickType ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(ratePerBrick) ||
        ratePerBrick < 0 ||
        body.cementBagsUsed === undefined ||
        body.cementBagsUsed === null ||
        !labours
      ) {
        return NextResponse.json(
          {
            error:
              "Date, shift, brick type, quantity, rate, cement bags used, and at least one labour are required.",
          },
          { status: 400 }
        )
      }

      const totalAmount = Math.round(quantity * ratePerBrick * 100) / 100
      const [created] = await db
        .insert(manufacturingTokens)
        .values({
          id,
          workDate,
          shift,
          brickType,
          quantity,
          ratePerBrick,
          totalAmount,
          cementBagsUsed,
          labours: labours || null,
          notes,
          createdAt: now,
        })
        .returning()

      invalidateCache("mfg:")
      return NextResponse.json({ item: created }, { status: 201 })
    }

    if (kind === "delivery") {
      const deliveryDate = String(body.deliveryDate ?? "").trim()
      const destination = String(body.destination ?? "").trim()
      const brickType = String(body.brickType ?? "").trim()
      const deliveryWork = body.deliveryWork
        ? String(body.deliveryWork).trim()
        : null
      const quantity = Number(body.quantity)
      const ratePerBrick = Number(body.ratePerBrick)
      const driver = body.driver ? String(body.driver).trim() : null
      const vehicle = body.vehicle ? String(body.vehicle).trim() : null
      const labours = Array.isArray(body.labours)
        ? body.labours.map((l) => String(l).trim()).filter(Boolean).join(", ")
        : body.labours
          ? String(body.labours).trim()
          : null
      const notes = body.notes ? String(body.notes).trim() : null

      if (
        !deliveryDate ||
        !destination ||
        !brickType ||
        !deliveryWork ||
        !labours ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(ratePerBrick) ||
        ratePerBrick < 0
      ) {
        return NextResponse.json(
          {
            error:
              "Date, destination project, brick type, unload work, quantity, rate, and labours are required.",
          },
          { status: 400 }
        )
      }

      const totalAmount = Math.round(quantity * ratePerBrick * 100) / 100
      const [created] = await db
        .insert(manufacturingDeliveries)
        .values({
          id,
          deliveryDate,
          destination,
          brickType,
          deliveryWork: deliveryWork || null,
          quantity,
          ratePerBrick,
          totalAmount,
          driver: driver || null,
          vehicle: vehicle || null,
          labours: labours || null,
          notes,
          createdAt: now,
        })
        .returning()

      // Mark one delivery token as one load of the driver and vehicle on Transport
      const hasDriver = Boolean(driver && driver.toLowerCase() !== "none")
      const hasVehicle = Boolean(vehicle && vehicle.toLowerCase() !== "none")
      if (hasDriver || hasVehicle) {
        const [projectRow, vehicleRow, existingDriverRow, driverRateRows] =
          await Promise.all([
            db
              .select({ id: constructionProjects.id })
              .from(constructionProjects)
              .where(eq(constructionProjects.name, destination))
              .limit(1),
            hasVehicle && vehicle
              ? db
                  .select({ id: vehicles.id, vehicleType: vehicles.vehicleType })
                  .from(vehicles)
                  .where(eq(vehicles.registrationNo, vehicle))
                  .limit(1)
              : Promise.resolve([]),
            hasDriver && driver
              ? db
                  .select({ id: drivers.id })
                  .from(drivers)
                  .where(eq(drivers.name, driver))
                  .limit(1)
              : Promise.resolve([]),
            db
              .select({
                vehicleType: transportDriverRates.vehicleType,
                costPerLoad: transportDriverRates.costPerLoad,
              })
              .from(transportDriverRates)
              .where(eq(transportDriverRates.isActive, true)),
          ])

        let resolvedDriverId = existingDriverRow[0]?.id ?? null
        if (!resolvedDriverId && hasDriver && driver) {
          const [driverUser] = await db
            .select({
              id: user.id,
              name: user.name,
              phone: user.phone,
              isActive: user.isActive,
            })
            .from(user)
            .where(eq(user.name, driver))
            .limit(1)
          if (driverUser) {
            await db
              .insert(drivers)
              .values({
                id: driverUser.id,
                name: driverUser.name,
                phone: driverUser.phone,
                isActive: driverUser.isActive,
                createdAt: now,
              })
              .onConflictDoNothing()
            resolvedDriverId = driverUser.id
          }
        }

        const matchedVehicle = vehicleRow[0]
        const matchedRate = matchedVehicle
          ? driverRateRows.find(
              (r) =>
                r.vehicleType.toLowerCase() ===
                matchedVehicle.vehicleType.toLowerCase()
            )
          : undefined
        const driverRatePerLoad = matchedRate?.costPerLoad ?? 0

        await db.insert(transportLoads).values({
          id: crypto.randomUUID(),
          loadDate: deliveryDate,
          loadType: "project_brick_delivery",
          graniteFactoryId: null,
          projectId: projectRow[0]?.id ?? null,
          driverId: resolvedDriverId,
          vehicleId: matchedVehicle?.id ?? null,
          loadCount: 1,
          driverRatePerLoad,
          driverTotalPayout: driverRatePerLoad,
          brickType,
          brickQuantity: quantity,
          materialName: null,
          quantityTons: 0,
          quantityBags: 0,
          settlementStatus: "pending",
          notes: notes
            ? `Brick Delivery (${destination}): ${notes}`
            : `Brick Delivery (${destination})`,
          createdAt: now,
        })
        invalidateCache("transport:")
      }

      invalidateCache("mfg:")
      return NextResponse.json({ item: created }, { status: 201 })
    }

    if (kind === "labour_work") {
      const workDate = String(body.workDate ?? "").trim()
      const workerNames = Array.isArray(body.workerNames)
        ? body.workerNames.map((w) => String(w).trim()).filter(Boolean)
        : body.workerName
          ? [String(body.workerName).trim()].filter(Boolean)
          : []
      const project = body.project ? String(body.project).trim() : null
      const labourRole = String(body.labourRole ?? "").trim()
      const daysWorked = 1
      const ratePerDay = Number(body.ratePerDay)
      const notes = body.notes ? String(body.notes).trim() : null

      if (!workDate || workerNames.length === 0 || !labourRole || !Number.isFinite(ratePerDay) || ratePerDay < 0) {
        return NextResponse.json({ error: "Valid date, labour selection, role, and rate per day are required." }, { status: 400 })
      }

      const totalAmount =
        Math.round(workerNames.length * daysWorked * ratePerDay * 100) / 100
      const [created] = await db
        .insert(manufacturingLabourWorks)
        .values({
          id,
          workDate,
          workerName: workerNames.join(", "),
          project,
          labourRole,
          daysWorked,
          ratePerDay,
          totalAmount,
          notes,
          createdAt: now,
        })
        .returning()

      invalidateCache("mfg:")
      return NextResponse.json(
        { item: created, items: [created] },
        { status: 201 }
      )
    }

    return NextResponse.json({ error: "Invalid manufacturing kind." }, { status: 400 })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save manufacturing record."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const forbidden = await requireManufacturingWrite(request)
    if (forbidden) return forbidden

    const body = (await request.json()) as Record<string, unknown>
    const kind = body?.kind
    const id = String(body?.id ?? "").trim()
    if (!id) {
      return NextResponse.json({ error: "id is required." }, { status: 400 })
    }

    const db = getDb()

    if (kind === "token") {
      const workDate = String(body.workDate ?? "").trim()
      const shift = String(body.shift ?? "Day").trim() || "Day"
      const brickType = String(body.brickType ?? "").trim()
      const quantity = Number(body.quantity)
      const ratePerBrick = Number(body.ratePerBrick)
      const cementBagsUsed = Math.max(
        0,
        Math.trunc(Number(body.cementBagsUsed ?? 0) || 0)
      )
      const labours = Array.isArray(body.labours)
        ? body.labours.map((l) => String(l).trim()).filter(Boolean).join(", ")
        : body.labours
          ? String(body.labours).trim()
          : null
      const notes = body.notes ? String(body.notes).trim() : null

      if (
        !workDate ||
        !brickType ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(ratePerBrick) ||
        ratePerBrick < 0 ||
        !labours
      ) {
        return NextResponse.json(
          { error: "Valid token fields are required." },
          { status: 400 }
        )
      }

      const totalAmount = Math.round(quantity * ratePerBrick * 100) / 100
      const [updated] = await db
        .update(manufacturingTokens)
        .set({
          workDate,
          shift,
          brickType,
          quantity,
          ratePerBrick,
          totalAmount,
          cementBagsUsed,
          labours,
          notes,
        })
        .where(eq(manufacturingTokens.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json({ error: "Token not found." }, { status: 404 })
      }
      invalidateCache("mfg:")
      return NextResponse.json({ item: updated })
    }

    if (kind === "delivery") {
      const deliveryDate = String(body.deliveryDate ?? "").trim()
      const destination = String(body.destination ?? "").trim()
      const brickType = String(body.brickType ?? "").trim()
      const deliveryWork = body.deliveryWork
        ? String(body.deliveryWork).trim()
        : null
      const quantity = Number(body.quantity)
      const ratePerBrick = Number(body.ratePerBrick)
      const driver = body.driver ? String(body.driver).trim() : null
      const vehicle = body.vehicle ? String(body.vehicle).trim() : null
      const labours = Array.isArray(body.labours)
        ? body.labours.map((l) => String(l).trim()).filter(Boolean).join(", ")
        : body.labours
          ? String(body.labours).trim()
          : null
      const notes = body.notes ? String(body.notes).trim() : null

      if (
        !deliveryDate ||
        !destination ||
        !brickType ||
        !deliveryWork ||
        !labours ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(ratePerBrick) ||
        ratePerBrick < 0
      ) {
        return NextResponse.json(
          {
            error:
              "Date, destination project, brick type, unload work, quantity, rate, and labours are required.",
          },
          { status: 400 }
        )
      }

      const totalAmount = Math.round(quantity * ratePerBrick * 100) / 100
      const [updated] = await db
        .update(manufacturingDeliveries)
        .set({
          deliveryDate,
          destination,
          brickType,
          deliveryWork: deliveryWork || null,
          quantity,
          ratePerBrick,
          totalAmount,
          driver: driver || null,
          vehicle: vehicle || null,
          labours: labours || null,
          notes,
        })
        .where(eq(manufacturingDeliveries.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json(
          { error: "Delivery not found." },
          { status: 404 }
        )
      }
      invalidateCache("mfg:")
      return NextResponse.json({ item: updated })
    }

    if (kind === "labour_work") {
      const workDate = String(body.workDate ?? "").trim()
      const workerNames = Array.isArray(body.workerNames)
        ? body.workerNames.map((w) => String(w).trim()).filter(Boolean)
        : body.workerName
          ? String(body.workerName)
              .split(",")
              .map((w) => w.trim())
              .filter(Boolean)
          : []
      const project = body.project ? String(body.project).trim() : null
      const labourRole = String(body.labourRole ?? "").trim()
      const daysWorked = 1
      const ratePerDay = Number(body.ratePerDay)
      const notes = body.notes ? String(body.notes).trim() : null

      if (
        !workDate ||
        workerNames.length === 0 ||
        !labourRole ||
        !Number.isFinite(ratePerDay) ||
        ratePerDay < 0
      ) {
        return NextResponse.json(
          { error: "Valid labour work fields are required." },
          { status: 400 }
        )
      }

      const totalAmount =
        Math.round(workerNames.length * daysWorked * ratePerDay * 100) / 100
      const [updated] = await db
        .update(manufacturingLabourWorks)
        .set({
          workDate,
          workerName: workerNames.join(", "),
          project,
          labourRole,
          daysWorked,
          ratePerDay,
          totalAmount,
          notes,
        })
        .where(eq(manufacturingLabourWorks.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json(
          { error: "Labour work not found." },
          { status: 404 }
        )
      }
      invalidateCache("mfg:")
      return NextResponse.json({ item: updated })
    }

    return NextResponse.json(
      { error: "Invalid manufacturing kind." },
      { status: 400 }
    )
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to update manufacturing record."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const forbidden = await requireManufacturingWrite(request)
    if (forbidden) return forbidden

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    const kind = searchParams.get("kind")

    if (!id || (kind !== "token" && kind !== "delivery" && kind !== "labour_work")) {
      return NextResponse.json({ error: "Valid id and kind are required." }, { status: 400 })
    }

    const db = getDb()
    if (kind === "token") {
      await db.delete(manufacturingTokens).where(eq(manufacturingTokens.id, id))
    } else if (kind === "delivery") {
      await db.delete(manufacturingDeliveries).where(eq(manufacturingDeliveries.id, id))
    } else {
      await db.delete(manufacturingLabourWorks).where(eq(manufacturingLabourWorks.id, id))
    }

    invalidateCache("mfg:")
    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete manufacturing record."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
