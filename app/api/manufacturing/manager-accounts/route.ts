import { and, desc, eq, inArray } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import {
  brickDeliveryCosts,
  brickManufacturingCosts,
  labourLedger,
  manufacturingDeliveries,
  manufacturingLabourWorks,
  manufacturingTokens,
  user,
} from "@/db/schema"
import { requireApiAuth } from "@/lib/api-auth"
import { getCached, invalidateCache } from "@/lib/db/cache"

const MANAGER_ACCOUNTS_TTL_MS = 30 * 1000

function parseNames(csv: string | null | undefined): string[] {
  if (!csv) return []
  return csv
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
}

export async function GET(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "manufacturing:read")
    if (!authResult.ok) return authResult.response

    const sessionUser = authResult.user
    const isLabourManager = sessionUser.role === "labour_manager"
    const cacheKey = `mfg:manager-accounts:${isLabourManager ? sessionUser.id : "all"}`

    const payload = await getCached(
      cacheKey,
      MANAGER_ACCOUNTS_TTL_MS,
      async () => {
        const db = getDb()

        const managerRows = await db
          .select({
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            image: user.image,
            dicebearUrl: user.dicebearUrl,
            isActive: user.isActive,
          })
          .from(user)
          .where(
            isLabourManager
              ? and(
                  eq(user.role, "labour_manager"),
                  eq(user.id, sessionUser.id)
                )
              : eq(user.role, "labour_manager")
          )
          .orderBy(desc(user.createdAt))

        const managerIds = managerRows.map((m) => m.id)

        const [
          labourRows,
          tokenRows,
          deliveryRows,
          dayWageRows,
          mfgCostRows,
          deliveryCostRows,
          ledgerRows,
        ] = await Promise.all([
          managerIds.length > 0
            ? db
                .select({
                  id: user.id,
                  name: user.name,
                  labourManagerId: user.labourManagerId,
                  isActive: user.isActive,
                })
                .from(user)
                .where(
                  and(
                    eq(user.role, "labour"),
                    inArray(user.labourManagerId, managerIds)
                  )
                )
            : Promise.resolve([]),
          db
            .select({
              id: manufacturingTokens.id,
              brickType: manufacturingTokens.brickType,
              quantity: manufacturingTokens.quantity,
              ratePerBrick: manufacturingTokens.ratePerBrick,
              labours: manufacturingTokens.labours,
            })
            .from(manufacturingTokens),
          db
            .select({
              id: manufacturingDeliveries.id,
              brickType: manufacturingDeliveries.brickType,
              deliveryWork: manufacturingDeliveries.deliveryWork,
              quantity: manufacturingDeliveries.quantity,
              ratePerBrick: manufacturingDeliveries.ratePerBrick,
              labours: manufacturingDeliveries.labours,
            })
            .from(manufacturingDeliveries),
          db
            .select({
              id: manufacturingLabourWorks.id,
              workerName: manufacturingLabourWorks.workerName,
              totalAmount: manufacturingLabourWorks.totalAmount,
            })
            .from(manufacturingLabourWorks),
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
          managerIds.length > 0
            ? db
                .select({
                  id: labourLedger.id,
                  entryDate: labourLedger.entryDate,
                  managerId: labourLedger.labourId,
                  managerName: labourLedger.labourName,
                  entryType: labourLedger.entryType,
                  amount: labourLedger.amount,
                  notes: labourLedger.notes,
                })
                .from(labourLedger)
                .where(inArray(labourLedger.labourId, managerIds))
                .orderBy(
                  desc(labourLedger.entryDate),
                  desc(labourLedger.createdAt)
                )
            : Promise.resolve([]),
        ])

        const mfgCostMap = new Map<string, number>()
        for (const row of mfgCostRows) {
          const key = row.brickType.trim().toLowerCase()
          if (row.isActive || !mfgCostMap.has(key)) {
            mfgCostMap.set(key, row.costPerBrick)
          }
        }

        const deliveryCostMap = new Map<string, number>()
        const deliveryFallbackMap = new Map<string, number>()
        for (const row of deliveryCostRows) {
          const brickKey = row.brickType.trim().toLowerCase()
          const workKey = row.workType.trim().toLowerCase()
          const fullKey = `${brickKey}::${workKey}`
          if (row.isActive || !deliveryCostMap.has(fullKey)) {
            deliveryCostMap.set(fullKey, row.costPerBrick)
          }
          if (row.isActive || !deliveryFallbackMap.has(brickKey)) {
            deliveryFallbackMap.set(brickKey, row.costPerBrick)
          }
        }

        const managers = managerRows.map((mgr) => {
          const assignedLabours = labourRows.filter(
            (l) => l.labourManagerId === mgr.id
          )
          const assignedNames = new Set(
            assignedLabours.map((l) => l.name.trim().toLowerCase())
          )

          let tokensEarned = 0
          for (const t of tokenRows) {
            const names = parseNames(t.labours)
            if (names.length === 0) continue
            const matchedCount = names.filter((n) =>
              assignedNames.has(n)
            ).length
            if (matchedCount === 0) continue
            const rate =
              mfgCostMap.get(t.brickType.trim().toLowerCase()) ??
              t.ratePerBrick
            const totalAmount = t.quantity * rate
            tokensEarned += (totalAmount / names.length) * matchedCount
          }

          let deliveriesEarned = 0
          for (const d of deliveryRows) {
            const names = parseNames(d.labours)
            if (names.length === 0) continue
            const matchedCount = names.filter((n) =>
              assignedNames.has(n)
            ).length
            if (matchedCount === 0) continue
            const brickKey = d.brickType.trim().toLowerCase()
            const workKey = (d.deliveryWork ?? "Ground Floor")
              .trim()
              .toLowerCase()
            const rate =
              deliveryCostMap.get(`${brickKey}::${workKey}`) ??
              deliveryFallbackMap.get(brickKey) ??
              d.ratePerBrick
            const totalAmount = d.quantity * rate
            deliveriesEarned += (totalAmount / names.length) * matchedCount
          }

          let dayWagesEarned = 0
          for (const w of dayWageRows) {
            const names = parseNames(w.workerName)
            if (names.length === 0) continue
            const matchedCount = names.filter((n) =>
              assignedNames.has(n)
            ).length
            if (matchedCount === 0) continue
            dayWagesEarned += (w.totalAmount / names.length) * matchedCount
          }

          tokensEarned = Math.round(tokensEarned * 100) / 100
          deliveriesEarned = Math.round(deliveriesEarned * 100) / 100
          dayWagesEarned = Math.round(dayWagesEarned * 100) / 100
          const totalEarned =
            Math.round(
              (tokensEarned + deliveriesEarned + dayWagesEarned) * 100
            ) / 100

          const mgrLedger = ledgerRows.filter((l) => l.managerId === mgr.id)
          const totalCash =
            Math.round(
              mgrLedger
                .filter((l) => l.entryType === "cash" || l.entryType === "payout")
                .reduce((s, l) => s + l.amount, 0) * 100
            ) / 100
          const totalUpi =
            Math.round(
              mgrLedger
                .filter((l) => l.entryType === "upi")
                .reduce((s, l) => s + l.amount, 0) * 100
            ) / 100
          const totalPaid =
            Math.round(
              mgrLedger.reduce((s, l) => s + l.amount, 0) * 100
            ) / 100
          const balanceDue =
            Math.round((totalEarned - totalPaid) * 100) / 100

          return {
            ...mgr,
            assignedLabourCount: assignedLabours.length,
            assignedLabourNames: assignedLabours.map((l) => l.name),
            tokensEarned,
            deliveriesEarned,
            dayWagesEarned,
            totalEarned,
            totalCash,
            totalUpi,
            totalPaid,
            balanceDue,
          }
        })

        return {
          managers,
          ledger: ledgerRows,
        }
      }
    )

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "private, max-age=15, stale-while-revalidate=30",
      },
    })
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to load Labour Manager accounts."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "manufacturing:write")
    if (!authResult.ok) return authResult.response

    const body = (await request.json()) as Record<string, unknown>
    const entryDate = String(body.entryDate ?? "").trim()
    const managerId = String(body.managerId ?? "").trim()
    const entryType = body.entryType === "upi" ? "upi" : "cash"
    const amount = Number(body.amount)
    const notes = body.notes ? String(body.notes).trim() : null

    if (
      !entryDate ||
      !managerId ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return NextResponse.json(
        { error: "Date, Labour Manager, and positive amount are required." },
        { status: 400 }
      )
    }

    if (entryType === "upi" && !notes) {
      return NextResponse.json(
        { error: "UPI reference/notes is required when payment type is UPI." },
        { status: 400 }
      )
    }

    const db = getDb()
    const [managerRow] = await db
      .select({ id: user.id, name: user.name, role: user.role })
      .from(user)
      .where(and(eq(user.id, managerId), eq(user.role, "labour_manager")))
      .limit(1)

    if (!managerRow) {
      return NextResponse.json(
        { error: "Selected Labour Manager not found." },
        { status: 404 }
      )
    }

    const [created] = await db
      .insert(labourLedger)
      .values({
        id: crypto.randomUUID(),
        entryDate,
        labourId: managerRow.id,
        labourName: managerRow.name,
        entryType,
        amount: Math.round(amount * 100) / 100,
        recordedById: authResult.user.id,
        notes,
        createdAt: new Date(),
      })
      .returning()

    invalidateCache("mfg:")
    return NextResponse.json(
      {
        entry: {
          id: created.id,
          entryDate: created.entryDate,
          managerId: created.labourId,
          managerName: created.labourName,
          entryType: created.entryType,
          amount: created.amount,
          notes: created.notes,
        },
      },
      { status: 201 }
    )
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to record Labour Manager payment."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "manufacturing:write")
    if (!authResult.ok) return authResult.response

    const body = (await request.json()) as Record<string, unknown>
    const id = String(body.id ?? "").trim()
    const entryDate = String(body.entryDate ?? "").trim()
    const entryType = body.entryType === "upi" ? "upi" : "cash"
    const amount = Number(body.amount)
    const notes = body.notes ? String(body.notes).trim() : null

    if (!id || !entryDate || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Valid id, date, and positive amount are required." },
        { status: 400 }
      )
    }

    if (entryType === "upi" && !notes) {
      return NextResponse.json(
        { error: "UPI reference/notes is required when payment type is UPI." },
        { status: 400 }
      )
    }

    const db = getDb()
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
        { error: "Payment entry not found." },
        { status: 404 }
      )
    }

    invalidateCache("mfg:")
    return NextResponse.json({
      entry: {
        id: updated.id,
        entryDate: updated.entryDate,
        managerId: updated.labourId,
        managerName: updated.labourName,
        entryType: updated.entryType,
        amount: updated.amount,
        notes: updated.notes,
      },
    })
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to update Labour Manager payment."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "manufacturing:write")
    if (!authResult.ok) return authResult.response

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    if (!id) {
      return NextResponse.json(
        { error: "Valid id is required." },
        { status: 400 }
      )
    }

    const db = getDb()
    await db.delete(labourLedger).where(eq(labourLedger.id, id))

    invalidateCache("mfg:")
    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to delete Labour Manager payment."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
