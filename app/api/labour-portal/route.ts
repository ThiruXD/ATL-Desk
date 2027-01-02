import { and, desc, eq, inArray, like } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import {
  brickDeliveryCosts,
  brickManufacturingCosts,
  labourAttendance,
  labourLedger,
  manufacturingDeliveries,
  manufacturingLabourWorks,
  manufacturingTokens,
  user,
} from "@/db/schema"
import { getAuth } from "@/lib/auth"
import { getCached, invalidateCache } from "@/lib/db/cache"
import { parsePagination } from "@/lib/db/pagination"

const LABOUR_PORTAL_TTL_MS = 30 * 1000

const MANAGER_ROLES = new Set(["admin", "manufacture_admin", "labour_manager"])
const WRITE_ROLES = new Set(["admin", "manufacture_admin"])

function containsWorkerName(csv: string | null, targetName: string): boolean {
  if (!csv || !targetName) return false
  const target = targetName.trim().toLowerCase()
  return csv
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .includes(target)
}

function splitCount(csv: string | null): number {
  if (!csv) return 1
  return (
    csv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean).length || 1
  )
}

export async function GET(request: Request) {
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    })
    const sessionUser = session?.user as
      | { id?: string; name?: string; role?: string }
      | undefined

    if (!sessionUser?.id) {
      return NextResponse.json(
        { error: "Please sign in to access the Labour Portal." },
        { status: 401 }
      )
    }
    const currentUserId = sessionUser.id

    const { searchParams } = new URL(request.url)
    const scopeParam = searchParams.get("scope")
    const scope =
      scopeParam === "labour"
        ? "labour"
        : scopeParam === "profile"
          ? "profile"
          : "manager"
    const { limit, offset } = parsePagination(request.url)
    const userRole = sessionUser.role ?? "labour"

    if (scope === "profile") {
      if (!MANAGER_ROLES.has(userRole)) {
        return NextResponse.json(
          { error: "Only Labour Manager or Admin can access this profile." },
          { status: 403 }
        )
      }

      const cacheKey = `labour-portal:profile:${currentUserId}`
      const payload = await getCached(
        cacheKey,
        LABOUR_PORTAL_TTL_MS,
        async () => {
          const db = getDb()
          const [profileRow] = await db
            .select({
              id: user.id,
              name: user.name,
              email: user.email,
              phone: user.phone,
              address: user.address,
              image: user.image,
              dicebearUrl: user.dicebearUrl,
              role: user.role,
              joinedDate: user.joinedDate,
              aadharNumber: user.aadharNumber,
              isActive: user.isActive,
              createdAt: user.createdAt,
            })
            .from(user)
            .where(eq(user.id, currentUserId))
            .limit(1)

          if (!profileRow) return null

          const assignedRows = await db
            .select({ isActive: user.isActive })
            .from(user)
            .where(
              and(
                eq(user.role, "labour"),
                eq(user.labourManagerId, currentUserId)
              )
            )

          return {
            profile: {
              ...profileRow,
              createdAt: profileRow.createdAt.toISOString(),
            },
            assignedLaboursCount: assignedRows.length,
            activeLaboursCount: assignedRows.filter((r) => r.isActive).length,
          }
        }
      )

      if (!payload) {
        return NextResponse.json(
          { error: "Profile not found." },
          { status: 404 }
        )
      }

      return NextResponse.json(payload, {
        headers: {
          "Cache-Control": "private, max-age=15, stale-while-revalidate=30",
        },
      })
    }

    if (scope === "manager") {
      if (!MANAGER_ROLES.has(userRole)) {
        return NextResponse.json(
          { error: "Only Labour Manager or Admin can access this portal." },
          { status: 403 }
        )
      }

      const isSuperOrMfgAdmin =
        userRole === "admin" || userRole === "manufacture_admin"
      const cacheKey = `labour-portal:manager:${isSuperOrMfgAdmin ? "all" : currentUserId}:${limit}:${offset}`

      const payload = await getCached(
        cacheKey,
        LABOUR_PORTAL_TTL_MS,
        async () => {
          const db = getDb()
          const labourWhere = isSuperOrMfgAdmin
            ? eq(user.role, "labour")
            : and(
                eq(user.role, "labour"),
                eq(user.labourManagerId, currentUserId)
              )

          const assignedLabours = await db
            .select({
              id: user.id,
              name: user.name,
              email: user.email,
              phone: user.phone,
              image: user.image,
              dicebearUrl: user.dicebearUrl,
              joinedDate: user.joinedDate,
              aadharNumber: user.aadharNumber,
              labourManagerId: user.labourManagerId,
              isActive: user.isActive,
            })
            .from(user)
            .where(labourWhere)
            .orderBy(desc(user.createdAt))
            .limit(100)

          const assignedIds = assignedLabours.map((l) => l.id)

          const [attendanceRows, ledgerRows, dayWageRows, tokenRows] =
            await Promise.all([
              assignedIds.length > 0
                ? db
                    .select({
                      id: labourAttendance.id,
                      attendanceDate: labourAttendance.attendanceDate,
                      labourId: labourAttendance.labourId,
                      labourName: labourAttendance.labourName,
                      shift: labourAttendance.shift,
                      status: labourAttendance.status,
                      tokenRef: labourAttendance.tokenRef,
                      notes: labourAttendance.notes,
                    })
                    .from(labourAttendance)
                    .where(inArray(labourAttendance.labourId, assignedIds))
                    .orderBy(
                      desc(labourAttendance.attendanceDate),
                      desc(labourAttendance.createdAt)
                    )
                    .limit(limit)
                    .offset(offset)
                : Promise.resolve([]),
              assignedIds.length > 0
                ? db
                    .select({
                      id: labourLedger.id,
                      entryDate: labourLedger.entryDate,
                      labourId: labourLedger.labourId,
                      labourName: labourLedger.labourName,
                      entryType: labourLedger.entryType,
                      amount: labourLedger.amount,
                      notes: labourLedger.notes,
                    })
                    .from(labourLedger)
                    .where(inArray(labourLedger.labourId, assignedIds))
                    .orderBy(
                      desc(labourLedger.entryDate),
                      desc(labourLedger.createdAt)
                    )
                    .limit(limit)
                    .offset(offset)
                : Promise.resolve([]),
              db
                .select({
                  id: manufacturingLabourWorks.id,
                  workDate: manufacturingLabourWorks.workDate,
                  workerName: manufacturingLabourWorks.workerName,
                  project: manufacturingLabourWorks.project,
                  labourRole: manufacturingLabourWorks.labourRole,
                  ratePerDay: manufacturingLabourWorks.ratePerDay,
                  totalAmount: manufacturingLabourWorks.totalAmount,
                  notes: manufacturingLabourWorks.notes,
                })
                .from(manufacturingLabourWorks)
                .orderBy(
                  desc(manufacturingLabourWorks.workDate),
                  desc(manufacturingLabourWorks.createdAt)
                )
                .limit(limit)
                .offset(offset),
              db
                .select({
                  id: manufacturingTokens.id,
                  workDate: manufacturingTokens.workDate,
                  shift: manufacturingTokens.shift,
                  brickType: manufacturingTokens.brickType,
                  quantity: manufacturingTokens.quantity,
                  totalAmount: manufacturingTokens.totalAmount,
                  labours: manufacturingTokens.labours,
                })
                .from(manufacturingTokens)
                .orderBy(
                  desc(manufacturingTokens.workDate),
                  desc(manufacturingTokens.createdAt)
                )
                .limit(limit)
                .offset(offset),
            ])

          return {
            labours: assignedLabours,
            attendance: attendanceRows,
            ledger: ledgerRows,
            dayWages: dayWageRows,
            tokens: tokenRows,
            pagination: { limit, offset },
          }
        }
      )

      return NextResponse.json(payload, {
        headers: {
          "Cache-Control": "private, max-age=15, stale-while-revalidate=30",
        },
      })
    }

    // scope === "labour"
    const requestedLabourId = searchParams.get("labourId")
    let targetLabourId =
      MANAGER_ROLES.has(userRole) && requestedLabourId
        ? requestedLabourId
        : currentUserId

    if (userRole === "labour_manager" && !requestedLabourId) {
      const db = getDb()
      const [firstAssigned] = await db
        .select({ id: user.id })
        .from(user)
        .where(
          and(
            eq(user.role, "labour"),
            eq(user.labourManagerId, currentUserId)
          )
        )
        .orderBy(desc(user.createdAt))
        .limit(1)
      if (firstAssigned) {
        targetLabourId = firstAssigned.id
      }
    }

    const cacheKey = `labour-portal:labour:${targetLabourId}:${limit}:${offset}`

    const payload = await getCached(cacheKey, LABOUR_PORTAL_TTL_MS, async () => {
      const db = getDb()
      const [profileRow] = await db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          address: user.address,
          image: user.image,
          dicebearUrl: user.dicebearUrl,
          joinedDate: user.joinedDate,
          aadharNumber: user.aadharNumber,
          labourManagerId: user.labourManagerId,
          role: user.role,
        })
        .from(user)
        .where(eq(user.id, targetLabourId))
        .limit(1)

      if (!profileRow) {
        return null
      }

      if (
        userRole === "labour_manager" &&
        profileRow.id !== currentUserId &&
        profileRow.labourManagerId !== currentUserId
      ) {
        return "forbidden" as const
      }

      let labourManagerName: string | null = null
      if (profileRow.labourManagerId) {
        const [mgr] = await db
          .select({ name: user.name })
          .from(user)
          .where(eq(user.id, profileRow.labourManagerId))
          .limit(1)
        labourManagerName = mgr?.name ?? null
      }

      const [
        attendanceRows,
        ledgerRows,
        candidateDayWages,
        candidateTokens,
        candidateDeliveries,
        mfgCostRows,
        deliveryCostRows,
      ] = await Promise.all([
          db
            .select({
              id: labourAttendance.id,
              attendanceDate: labourAttendance.attendanceDate,
              shift: labourAttendance.shift,
              status: labourAttendance.status,
              tokenRef: labourAttendance.tokenRef,
              notes: labourAttendance.notes,
            })
            .from(labourAttendance)
            .where(eq(labourAttendance.labourId, targetLabourId))
            .orderBy(
              desc(labourAttendance.attendanceDate),
              desc(labourAttendance.createdAt)
            )
            .limit(limit)
            .offset(offset),
          db
            .select({
              id: labourLedger.id,
              entryDate: labourLedger.entryDate,
              entryType: labourLedger.entryType,
              amount: labourLedger.amount,
              notes: labourLedger.notes,
            })
            .from(labourLedger)
            .where(eq(labourLedger.labourId, targetLabourId))
            .orderBy(desc(labourLedger.entryDate), desc(labourLedger.createdAt))
            .limit(limit)
            .offset(offset),
          db
            .select({
              id: manufacturingLabourWorks.id,
              workDate: manufacturingLabourWorks.workDate,
              workerName: manufacturingLabourWorks.workerName,
              project: manufacturingLabourWorks.project,
              labourRole: manufacturingLabourWorks.labourRole,
              ratePerDay: manufacturingLabourWorks.ratePerDay,
              totalAmount: manufacturingLabourWorks.totalAmount,
              notes: manufacturingLabourWorks.notes,
            })
            .from(manufacturingLabourWorks)
            .where(like(manufacturingLabourWorks.workerName, `%${profileRow.name}%`))
            .orderBy(desc(manufacturingLabourWorks.workDate))
            .limit(limit)
            .offset(offset),
          db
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
            .where(like(manufacturingTokens.labours, `%${profileRow.name}%`))
            .orderBy(desc(manufacturingTokens.workDate))
            .limit(limit)
            .offset(offset),
          db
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
            .where(like(manufacturingDeliveries.labours, `%${profileRow.name}%`))
            .orderBy(desc(manufacturingDeliveries.deliveryDate))
            .limit(limit)
            .offset(offset),
          db
            .select({
              brickType: brickManufacturingCosts.brickType,
              costPerBrick: brickManufacturingCosts.costPerBrick,
              isActive: brickManufacturingCosts.isActive,
            })
            .from(brickManufacturingCosts),
          db
            .select({
              brickType: brickDeliveryCosts.brickType,
              workType: brickDeliveryCosts.workType,
              costPerBrick: brickDeliveryCosts.costPerBrick,
              isActive: brickDeliveryCosts.isActive,
            })
            .from(brickDeliveryCosts),
        ])

      const mfgCostMap = new Map<string, number>()
      for (const row of mfgCostRows) {
        const key = row.brickType.trim().toLowerCase()
        if (row.isActive || !mfgCostMap.has(key)) {
          mfgCostMap.set(key, row.costPerBrick)
        }
      }

      const deliveryCostMap = new Map<string, number>()
      const deliveryBrickFallbackMap = new Map<string, number>()
      for (const row of deliveryCostRows) {
        const brickKey = row.brickType.trim().toLowerCase()
        const workKey = row.workType.trim().toLowerCase()
        const fullKey = `${brickKey}::${workKey}`
        if (row.isActive || !deliveryCostMap.has(fullKey)) {
          deliveryCostMap.set(fullKey, row.costPerBrick)
        }
        if (row.isActive || !deliveryBrickFallbackMap.has(brickKey)) {
          deliveryBrickFallbackMap.set(brickKey, row.costPerBrick)
        }
      }

      const ownDayWages = candidateDayWages
        .filter((w) => containsWorkerName(w.workerName, profileRow.name))
        .map((w) => {
          const labourCount = splitCount(w.workerName)
          return {
            ...w,
            labourCount,
            ownShare:
              Math.round((w.totalAmount / labourCount) * 100) / 100,
          }
        })

      const ownTokens = candidateTokens
        .filter((t) => containsWorkerName(t.labours, profileRow.name))
        .map((t) => {
          const configuredRate = mfgCostMap.get(
            t.brickType.trim().toLowerCase()
          )
          const ratePerBrick = configuredRate ?? t.ratePerBrick
          const totalAmount =
            Math.round(t.quantity * ratePerBrick * 100) / 100
          const labourCount = splitCount(t.labours)
          return {
            ...t,
            ratePerBrick,
            totalAmount,
            labourCount,
            ownShare: Math.round((totalAmount / labourCount) * 100) / 100,
          }
        })

      const ownDeliveries = candidateDeliveries
        .filter((d) => containsWorkerName(d.labours, profileRow.name))
        .map((d) => {
          const brickKey = d.brickType.trim().toLowerCase()
          const workKey = (d.deliveryWork ?? "Ground Floor")
            .trim()
            .toLowerCase()
          const configuredRate =
            deliveryCostMap.get(`${brickKey}::${workKey}`) ??
            deliveryBrickFallbackMap.get(brickKey)
          const ratePerBrick = configuredRate ?? d.ratePerBrick
          const totalAmount =
            Math.round(d.quantity * ratePerBrick * 100) / 100
          const labourCount = splitCount(d.labours)
          return {
            ...d,
            ratePerBrick,
            totalAmount,
            labourCount,
            ownShare: Math.round((totalAmount / labourCount) * 100) / 100,
          }
        })

      const totalPresentDays = attendanceRows.filter(
        (a) => a.status === "present"
      ).length
      const totalHalfDays = attendanceRows.filter(
        (a) => a.status === "half_day"
      ).length
      const tokensEarned =
        Math.round(ownTokens.reduce((s, t) => s + t.ownShare, 0) * 100) / 100
      const deliveriesEarned =
        Math.round(ownDeliveries.reduce((s, d) => s + d.ownShare, 0) * 100) /
        100
      const dayWagesEarned =
        Math.round(ownDayWages.reduce((s, w) => s + w.ownShare, 0) * 100) / 100
      const totalEarned =
        Math.round((tokensEarned + deliveriesEarned + dayWagesEarned) * 100) /
        100
      const totalAdvances =
        Math.round(
          ledgerRows
            .filter((l) => l.entryType === "advance")
            .reduce((s, l) => s + l.amount, 0) * 100
        ) / 100
      const totalPayouts =
        Math.round(
          ledgerRows
            .filter((l) => l.entryType === "payout")
            .reduce((s, l) => s + l.amount, 0) * 100
        ) / 100
      const balanceDue =
        Math.round((totalEarned - totalAdvances - totalPayouts) * 100) / 100

      return {
        profile: {
          ...profileRow,
          labourManagerName,
        },
        attendance: attendanceRows,
        dayWages: ownDayWages,
        tokens: ownTokens,
        deliveries: ownDeliveries,
        ledger: ledgerRows,
        summary: {
          totalPresentDays,
          totalHalfDays,
          tokensEarned,
          deliveriesEarned,
          dayWagesEarned,
          totalEarned,
          totalAdvances,
          totalPayouts,
          balanceDue,
        },
        pagination: { limit, offset },
      }
    })

    if (payload === "forbidden") {
      return NextResponse.json(
        { error: "You can only view labours assigned to you." },
        { status: 403 }
      )
    }

    if (!payload) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 })
    }

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "private, max-age=15, stale-while-revalidate=30",
      },
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load labour portal."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    })
    const sessionUser = session?.user as
      | { id?: string; role?: string }
      | undefined

    if (!sessionUser?.id || !WRITE_ROLES.has(sessionUser.role ?? "")) {
      return NextResponse.json(
        { error: "Forbidden: read-only access for your role." },
        { status: 403 }
      )
    }

    const body = (await request.json()) as Record<string, unknown>
    const kind = body?.kind
    const db = getDb()
    const now = new Date()

    if (kind === "attendance") {
      const attendanceDate = String(body.attendanceDate ?? "").trim()
      const shift = body.shift === "Night" ? "Night" : "Day"
      const status =
        body.status === "half_day" || body.status === "absent"
          ? body.status
          : "present"
      const tokenRef = body.tokenRef ? String(body.tokenRef).trim() : null
      const notes = body.notes ? String(body.notes).trim() : null
      const labourIds = Array.isArray(body.labourIds)
        ? body.labourIds.map((id) => String(id).trim()).filter(Boolean)
        : body.labourId
          ? [String(body.labourId).trim()].filter(Boolean)
          : []

      if (!attendanceDate || labourIds.length === 0) {
        return NextResponse.json(
          { error: "Date and at least one labour are required." },
          { status: 400 }
        )
      }

      const labourUsers = await db
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(inArray(user.id, labourIds))

      if (labourUsers.length === 0) {
        return NextResponse.json(
          { error: "Selected labour profiles were not found." },
          { status: 404 }
        )
      }

      const rows = labourUsers.map((l) => ({
        id: crypto.randomUUID(),
        attendanceDate,
        labourId: l.id,
        labourName: l.name,
        shift,
        status: status as "present" | "half_day" | "absent",
        tokenRef,
        markedById: sessionUser.id!,
        notes,
        createdAt: now,
      }))

      const createdRows = await db
        .insert(labourAttendance)
        .values(rows)
        .returning()

      invalidateCache("labour-portal:")
      return NextResponse.json(
        { item: createdRows[0], items: createdRows },
        { status: 201 }
      )
    }

    if (kind === "ledger") {
      const entryDate = String(body.entryDate ?? "").trim()
      const labourId = String(body.labourId ?? "").trim()
      const entryType = body.entryType === "payout" ? "payout" : "advance"
      const amount = Number(body.amount)
      const notes = body.notes ? String(body.notes).trim() : null

      if (
        !entryDate ||
        !labourId ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        return NextResponse.json(
          { error: "Date, labour, and positive amount are required." },
          { status: 400 }
        )
      }

      const [labourUser] = await db
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(eq(user.id, labourId))
        .limit(1)

      if (!labourUser) {
        return NextResponse.json(
          { error: "Selected labour profile not found." },
          { status: 404 }
        )
      }

      const [created] = await db
        .insert(labourLedger)
        .values({
          id: crypto.randomUUID(),
          entryDate,
          labourId: labourUser.id,
          labourName: labourUser.name,
          entryType,
          amount: Math.round(amount * 100) / 100,
          recordedById: sessionUser.id!,
          notes,
          createdAt: now,
        })
        .returning()

      invalidateCache("labour-portal:")
      return NextResponse.json({ item: created }, { status: 201 })
    }

    return NextResponse.json({ error: "Invalid kind." }, { status: 400 })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save labour entry."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    })
    const sessionUser = session?.user as
      | { id?: string; role?: string }
      | undefined

    const body = (await request.json()) as Record<string, unknown>
    const id = String(body?.id ?? "").trim()
    const kind = body?.kind

    if (kind === "labour_email") {
      if (!sessionUser?.id || !MANAGER_ROLES.has(sessionUser.role ?? "")) {
        return NextResponse.json(
          { error: "Only Labour Manager or Admin can update labour email." },
          { status: 403 }
        )
      }

      if (!id) {
        return NextResponse.json({ error: "id is required." }, { status: 400 })
      }

      const email = String(body.email ?? "").trim().toLowerCase()
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json(
          { error: "Please enter a valid email address." },
          { status: 400 }
        )
      }

      const db = getDb()
      const [target] = await db
        .select({
          id: user.id,
          role: user.role,
          labourManagerId: user.labourManagerId,
        })
        .from(user)
        .where(eq(user.id, id))
        .limit(1)

      if (!target || target.role !== "labour") {
        return NextResponse.json(
          { error: "Labour profile not found." },
          { status: 404 }
        )
      }

      if (
        sessionUser.role === "labour_manager" &&
        target.labourManagerId !== sessionUser.id
      ) {
        return NextResponse.json(
          { error: "You can only edit emails for labours assigned to you." },
          { status: 403 }
        )
      }

      try {
        const [updated] = await db
          .update(user)
          .set({ email, updatedAt: new Date() })
          .where(eq(user.id, id))
          .returning({ id: user.id, email: user.email })

        invalidateCache("labour-portal:")
        invalidateCache("profiles:")
        return NextResponse.json({ updated })
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to update email."
        const isConflict =
          msg.toLowerCase().includes("unique") ||
          msg.toLowerCase().includes("constraint")
        return NextResponse.json(
          {
            error: isConflict
              ? "A profile with this email address already exists."
              : msg,
          },
          { status: isConflict ? 409 : 500 }
        )
      }
    }

    if (!sessionUser?.id || !WRITE_ROLES.has(sessionUser.role ?? "")) {
      return NextResponse.json(
        { error: "Forbidden: read-only access for your role." },
        { status: 403 }
      )
    }

    if (!id) {
      return NextResponse.json({ error: "id is required." }, { status: 400 })
    }

    const db = getDb()

    if (kind === "attendance") {
      const attendanceDate = String(body.attendanceDate ?? "").trim()
      const shift = body.shift === "Night" ? "Night" : "Day"
      const status =
        body.status === "half_day" || body.status === "absent"
          ? body.status
          : "present"
      const tokenRef = body.tokenRef ? String(body.tokenRef).trim() : null
      const notes = body.notes ? String(body.notes).trim() : null

      if (!attendanceDate) {
        return NextResponse.json(
          { error: "Attendance date is required." },
          { status: 400 }
        )
      }

      const [updated] = await db
        .update(labourAttendance)
        .set({
          attendanceDate,
          shift,
          status,
          tokenRef,
          notes,
        })
        .where(eq(labourAttendance.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json(
          { error: "Attendance record not found." },
          { status: 404 }
        )
      }

      invalidateCache("labour-portal:")
      return NextResponse.json({ item: updated })
    }

    if (kind === "ledger") {
      const entryDate = String(body.entryDate ?? "").trim()
      const entryType = body.entryType === "payout" ? "payout" : "advance"
      const amount = Number(body.amount)
      const notes = body.notes ? String(body.notes).trim() : null

      if (!entryDate || !Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Date and positive amount are required." },
          { status: 400 }
        )
      }

      const [updated] = await db
        .update(labourLedger)
        .set({
          entryDate,
          entryType,
          amount: Math.round(amount * 100) / 100,
          notes,
        })
        .where(eq(labourLedger.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json(
          { error: "Ledger entry not found." },
          { status: 404 }
        )
      }

      invalidateCache("labour-portal:")
      return NextResponse.json({ item: updated })
    }

    return NextResponse.json({ error: "Invalid kind." }, { status: 400 })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update entry."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    })
    const sessionUser = session?.user as
      | { id?: string; role?: string }
      | undefined

    if (!sessionUser?.id || !WRITE_ROLES.has(sessionUser.role ?? "")) {
      return NextResponse.json(
        { error: "Forbidden: read-only access for your role." },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    const kind = searchParams.get("kind")

    if (!id || (kind !== "attendance" && kind !== "ledger")) {
      return NextResponse.json(
        { error: "Valid id and kind are required." },
        { status: 400 }
      )
    }

    const db = getDb()
    if (kind === "attendance") {
      await db.delete(labourAttendance).where(eq(labourAttendance.id, id))
    } else {
      await db.delete(labourLedger).where(eq(labourLedger.id, id))
    }

    invalidateCache("labour-portal:")
    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete entry."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
