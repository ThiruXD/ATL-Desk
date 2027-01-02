import { asc, desc, eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import {
  drivers,
  graniteFactories,
  transportLoads,
  user,
  vehicles,
} from "@/db/schema"
import { requireApiAuth } from "@/lib/api-auth"
import { getCached, invalidateCache } from "@/lib/db/cache"
import { parsePagination } from "@/lib/db/pagination"

const TRANSPORT_TTL_MS = 60 * 1000

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const compact = searchParams.get("compact") === "1"
    const authResult = await requireApiAuth(
      request,
      compact
        ? [
            "transport:read",
            "transport:own_loads",
            "transport:factory_portal",
            "manufacturing:read",
          ]
        : [
            "transport:read",
            "transport:own_loads",
            "transport:factory_portal",
          ]
    )
    if (!authResult.ok) return authResult.response

    const { limit, offset } = parsePagination(request.url)
    const graniteFactoryId = searchParams.get("graniteFactoryId")
    const cacheKey = `transport:${compact ? "compact" : "full"}:${graniteFactoryId ?? "all"}:${limit}:${offset}`

    const payload = await getCached(cacheKey, TRANSPORT_TTL_MS, async () => {
      const db = getDb()

      if (compact) {
        const [driverRows, vehicleRows, driverUsers] = await Promise.all([
          db
            .select({
              id: drivers.id,
              name: drivers.name,
            })
            .from(drivers)
            .orderBy(asc(drivers.name)),
          db
            .select({
              id: vehicles.id,
              registrationNo: vehicles.registrationNo,
              vehicleType: vehicles.vehicleType,
            })
            .from(vehicles)
            .orderBy(asc(vehicles.registrationNo)),
          db
            .select({
              id: user.id,
              name: user.name,
            })
            .from(user)
            .where(eq(user.role, "driver"))
            .orderBy(asc(user.name)),
        ])

        const driverIds = new Set(driverRows.map((d) => d.id))
        const mergedDrivers = [
          ...driverRows,
          ...driverUsers.filter((u) => !driverIds.has(u.id)),
        ].sort((a, b) => a.name.localeCompare(b.name))

        return {
          factories: [],
          drivers: mergedDrivers,
          vehicles: vehicleRows,
          loads: [],
          pagination: { limit, offset },
        }
      }
      const loadsBase = db
        .select({
          id: transportLoads.id,
          loadDate: transportLoads.loadDate,
          loadType: transportLoads.loadType,
          graniteFactoryId: transportLoads.graniteFactoryId,
          projectId: transportLoads.projectId,
          driverId: transportLoads.driverId,
          vehicleId: transportLoads.vehicleId,
          loadCount: transportLoads.loadCount,
          driverRatePerLoad: transportLoads.driverRatePerLoad,
          driverTotalPayout: transportLoads.driverTotalPayout,
          brickType: transportLoads.brickType,
          brickQuantity: transportLoads.brickQuantity,
          materialName: transportLoads.materialName,
          quantityTons: transportLoads.quantityTons,
          quantityBags: transportLoads.quantityBags,
          settlementStatus: transportLoads.settlementStatus,
          notes: transportLoads.notes,
        })
        .from(transportLoads)

      const [
        factoryRows,
        driverRows,
        vehicleRows,
        loadRows,
        driverUsers,
        factoryUsers,
      ] = await Promise.all([
        db
          .select({
            id: graniteFactories.id,
            name: graniteFactories.name,
            contactName: graniteFactories.contactName,
            phone: graniteFactories.phone,
            address: graniteFactories.address,
            isActive: graniteFactories.isActive,
          })
          .from(graniteFactories)
          .orderBy(asc(graniteFactories.name)),
        db
          .select({
            id: drivers.id,
            name: drivers.name,
            phone: drivers.phone,
            licenseNo: drivers.licenseNo,
            isActive: drivers.isActive,
          })
          .from(drivers)
          .orderBy(asc(drivers.name)),
        db
          .select({
            id: vehicles.id,
            registrationNo: vehicles.registrationNo,
            vehicleType: vehicles.vehicleType,
            averageMileage: vehicles.averageMileage,
            isActive: vehicles.isActive,
          })
          .from(vehicles)
          .orderBy(asc(vehicles.registrationNo)),
        graniteFactoryId
          ? loadsBase
              .where(eq(transportLoads.graniteFactoryId, graniteFactoryId))
              .orderBy(desc(transportLoads.loadDate), desc(transportLoads.createdAt))
              .limit(limit)
              .offset(offset)
          : loadsBase
              .orderBy(desc(transportLoads.loadDate), desc(transportLoads.createdAt))
              .limit(limit)
              .offset(offset),
        db
          .select({
            id: user.id,
            name: user.name,
            phone: user.phone,
            isActive: user.isActive,
          })
          .from(user)
          .where(eq(user.role, "driver"))
          .orderBy(asc(user.name)),
        db
          .select({
            id: user.id,
            name: user.name,
            phone: user.phone,
            isActive: user.isActive,
          })
          .from(user)
          .where(eq(user.role, "granite_factory"))
          .orderBy(asc(user.name)),
      ])

      const driverIds = new Set(driverRows.map((d) => d.id))
      const mergedDrivers = [
        ...driverRows,
        ...driverUsers
          .filter((u) => !driverIds.has(u.id))
          .map((u) => ({
            id: u.id,
            name: u.name,
            phone: u.phone,
            licenseNo: null,
            isActive: u.isActive,
          })),
      ].sort((a, b) => a.name.localeCompare(b.name))

      const factoryIds = new Set(factoryRows.map((f) => f.id))
      const mergedFactories = [
        ...factoryRows,
        ...factoryUsers
          .filter((u) => !factoryIds.has(u.id))
          .map((u) => ({
            id: u.id,
            name: u.name,
            contactName: null,
            phone: u.phone,
            address: null,
            isActive: u.isActive,
          })),
      ].sort((a, b) => a.name.localeCompare(b.name))

      return {
        factories: mergedFactories,
        drivers: mergedDrivers,
        vehicles: vehicleRows,
        loads: loadRows,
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
      error instanceof Error ? error.message : "Failed to load transport data."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "transport:write")
    if (!authResult.ok) return authResult.response

    const body = (await request.json()) as Record<string, unknown>
    const kind = body?.kind
    const db = getDb()
    const id = crypto.randomUUID()
    const now = new Date()

    if (kind === "factory") {
      const name = String(body.name ?? "").trim()
      if (!name) {
        return NextResponse.json({ error: "Factory name is required." }, { status: 400 })
      }
      const [created] = await db
        .insert(graniteFactories)
        .values({
          id,
          name,
          contactName: body.contactName ? String(body.contactName).trim() : null,
          phone: body.phone ? String(body.phone).trim() : null,
          address: body.address ? String(body.address).trim() : null,
          isActive: true,
          createdAt: now,
        })
        .returning()

      invalidateCache("transport:")
      return NextResponse.json({ item: created }, { status: 201 })
    }

    if (kind === "driver") {
      const name = String(body.name ?? "").trim()
      if (!name) {
        return NextResponse.json({ error: "Driver name is required." }, { status: 400 })
      }
      const [created] = await db
        .insert(drivers)
        .values({
          id,
          name,
          phone: body.phone ? String(body.phone).trim() : null,
          licenseNo: body.licenseNo ? String(body.licenseNo).trim() : null,
          isActive: true,
          createdAt: now,
        })
        .returning()

      invalidateCache("transport:")
      return NextResponse.json({ item: created }, { status: 201 })
    }

    if (kind === "vehicle") {
      const registrationNo = String(body.registrationNo ?? "").trim().toUpperCase()
      const vehicleType = String(body.vehicleType ?? "").trim()
      const rawMileage = body.averageMileage
      const averageMileage =
        rawMileage !== undefined && rawMileage !== null && rawMileage !== ""
          ? Number(rawMileage)
          : null
      if (!registrationNo || !vehicleType) {
        return NextResponse.json({ error: "Registration number and vehicle type are required." }, { status: 400 })
      }
      if (
        averageMileage !== null &&
        (!Number.isFinite(averageMileage) || averageMileage < 0)
      ) {
        return NextResponse.json(
          { error: "Average mileage must be a valid non-negative number." },
          { status: 400 }
        )
      }
      const [created] = await db
        .insert(vehicles)
        .values({
          id,
          registrationNo,
          vehicleType,
          averageMileage,
          assignedDriverId: null,
          isActive: true,
          createdAt: now,
        })
        .returning()

      invalidateCache("transport:")
      invalidateCache("settings:brick-costs")
      return NextResponse.json({ item: created }, { status: 201 })
    }

    if (kind === "load") {
      const loadDate = String(body.loadDate ?? "").trim()
      const loadType = body.loadType
      if (
        !loadDate ||
        (loadType !== "slurry_haulage" && loadType !== "raw_material")
      ) {
        return NextResponse.json({ error: "Valid load date and load type are required." }, { status: 400 })
      }

      const loadCount = Math.max(1, Math.trunc(Number(body.loadCount ?? 1) || 1))
      const driverRatePerLoad = Number(body.driverRatePerLoad ?? 0)
      const safeRate = Number.isFinite(driverRatePerLoad) && driverRatePerLoad >= 0 ? driverRatePerLoad : 0
      const driverTotalPayout = Math.round(loadCount * safeRate * 100) / 100

      const [created] = await db
        .insert(transportLoads)
        .values({
          id,
          loadDate,
          loadType,
          graniteFactoryId: body.graniteFactoryId ? String(body.graniteFactoryId).trim() : null,
          projectId: body.projectId ? String(body.projectId).trim() : null,
          driverId: body.driverId ? String(body.driverId).trim() : null,
          vehicleId: body.vehicleId ? String(body.vehicleId).trim() : null,
          loadCount,
          driverRatePerLoad: safeRate,
          driverTotalPayout,
          brickType: body.brickType ? String(body.brickType).trim() : null,
          brickQuantity: body.brickQuantity ? Math.trunc(Number(body.brickQuantity)) : null,
          materialName: body.materialName ? String(body.materialName).trim() : null,
          quantityTons: body.quantityTons ? Number(body.quantityTons) : 0,
          quantityBags: body.quantityBags ? Math.trunc(Number(body.quantityBags)) : 0,
          settlementStatus: "pending",
          notes: body.notes ? String(body.notes).trim() : null,
          createdAt: now,
        })
        .returning()

      invalidateCache("transport:")
      return NextResponse.json({ item: created }, { status: 201 })
    }

    return NextResponse.json({ error: "Invalid transport kind." }, { status: 400 })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save transport record."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "transport:write")
    if (!authResult.ok) return authResult.response

    const body = (await request.json()) as Record<string, unknown>
    const id = String(body?.id ?? "").trim()
    const kind = body?.kind

    if (!id) {
      return NextResponse.json({ error: "id is required." }, { status: 400 })
    }

    const db = getDb()

    if (kind === "factory") {
      const name = String(body.name ?? "").trim()
      if (!name) {
        return NextResponse.json({ error: "Factory name is required." }, { status: 400 })
      }
      const [updated] = await db
        .update(graniteFactories)
        .set({
          name,
          contactName: body.contactName ? String(body.contactName).trim() : null,
          phone: body.phone ? String(body.phone).trim() : null,
          address: body.address ? String(body.address).trim() : null,
        })
        .where(eq(graniteFactories.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json({ error: "Factory not found." }, { status: 404 })
      }
      invalidateCache("transport:")
      return NextResponse.json({ item: updated })
    }

    if (kind === "driver") {
      const name = String(body.name ?? "").trim()
      if (!name) {
        return NextResponse.json({ error: "Driver name is required." }, { status: 400 })
      }
      const [updated] = await db
        .update(drivers)
        .set({
          name,
          phone: body.phone ? String(body.phone).trim() : null,
          licenseNo: body.licenseNo ? String(body.licenseNo).trim() : null,
        })
        .where(eq(drivers.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json({ error: "Driver not found." }, { status: 404 })
      }
      invalidateCache("transport:")
      return NextResponse.json({ item: updated })
    }

    if (kind === "vehicle") {
      const registrationNo = String(body.registrationNo ?? "").trim().toUpperCase()
      const vehicleType = String(body.vehicleType ?? "").trim()
      const rawMileage = body.averageMileage
      const averageMileage =
        rawMileage !== undefined && rawMileage !== null && rawMileage !== ""
          ? Number(rawMileage)
          : null
      if (!registrationNo || !vehicleType) {
        return NextResponse.json(
          { error: "Registration no and vehicle type are required." },
          { status: 400 }
        )
      }
      if (
        averageMileage !== null &&
        (!Number.isFinite(averageMileage) || averageMileage < 0)
      ) {
        return NextResponse.json(
          { error: "Average mileage must be a valid non-negative number." },
          { status: 400 }
        )
      }
      const [updated] = await db
        .update(vehicles)
        .set({
          registrationNo,
          vehicleType,
          averageMileage,
          assignedDriverId: null,
        })
        .where(eq(vehicles.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json({ error: "Vehicle not found." }, { status: 404 })
      }
      invalidateCache("transport:")
      invalidateCache("settings:brick-costs")
      return NextResponse.json({ item: updated })
    }

    if (kind === "load") {
      const loadDate = String(body.loadDate ?? "").trim()
      const loadType = body.loadType
      if (
        !loadDate ||
        (loadType !== "slurry_haulage" &&
          loadType !== "project_brick_delivery" &&
          loadType !== "raw_material")
      ) {
        return NextResponse.json(
          { error: "Valid load date and load type are required." },
          { status: 400 }
        )
      }
      const loadCount = Math.max(1, Math.trunc(Number(body.loadCount ?? 1) || 1))
      const driverRatePerLoad = Number(body.driverRatePerLoad ?? 0)
      const safeRate =
        Number.isFinite(driverRatePerLoad) && driverRatePerLoad >= 0
          ? driverRatePerLoad
          : 0
      const driverTotalPayout = Math.round(loadCount * safeRate * 100) / 100

      const [updated] = await db
        .update(transportLoads)
        .set({
          loadDate,
          loadType,
          graniteFactoryId: body.graniteFactoryId
            ? String(body.graniteFactoryId).trim()
            : null,
          projectId: body.projectId ? String(body.projectId).trim() : null,
          driverId: body.driverId ? String(body.driverId).trim() : null,
          vehicleId: body.vehicleId ? String(body.vehicleId).trim() : null,
          loadCount,
          driverRatePerLoad: safeRate,
          driverTotalPayout,
          brickType: body.brickType ? String(body.brickType).trim() : null,
          brickQuantity: body.brickQuantity
            ? Math.trunc(Number(body.brickQuantity))
            : null,
          materialName: body.materialName
            ? String(body.materialName).trim()
            : null,
          quantityTons: body.quantityTons ? Number(body.quantityTons) : 0,
          quantityBags: body.quantityBags
            ? Math.trunc(Number(body.quantityBags))
            : 0,
        })
        .where(eq(transportLoads.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json({ error: "Load not found." }, { status: 404 })
      }
      invalidateCache("transport:")
      return NextResponse.json({ item: updated })
    }

    const settlementStatus = body?.settlementStatus
    if (settlementStatus !== "pending" && settlementStatus !== "settled") {
      return NextResponse.json(
        { error: "Valid id and settlementStatus are required." },
        { status: 400 }
      )
    }

    const [updated] = await db
      .update(transportLoads)
      .set({ settlementStatus })
      .where(eq(transportLoads.id, id))
      .returning()

    if (!updated) {
      return NextResponse.json({ error: "Load not found." }, { status: 404 })
    }

    invalidateCache("transport:")
    return NextResponse.json({ item: updated })
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to update transport record."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "transport:write")
    if (!authResult.ok) return authResult.response

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    const kind = searchParams.get("kind")

    if (
      !id ||
      (kind !== "factory" &&
        kind !== "driver" &&
        kind !== "vehicle" &&
        kind !== "load")
    ) {
      return NextResponse.json({ error: "Valid id and kind are required." }, { status: 400 })
    }

    const db = getDb()
    if (kind === "factory") {
      await db.delete(graniteFactories).where(eq(graniteFactories.id, id))
    } else if (kind === "driver") {
      await db.delete(drivers).where(eq(drivers.id, id))
    } else if (kind === "vehicle") {
      await db.delete(vehicles).where(eq(vehicles.id, id))
      invalidateCache("settings:brick-costs")
    } else {
      await db.delete(transportLoads).where(eq(transportLoads.id, id))
    }

    invalidateCache("transport:")
    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete transport record."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
