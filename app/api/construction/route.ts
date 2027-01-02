import { desc, eq, inArray } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import {
  constructionProjects,
  masonBricklayingTokens,
  projectBrickRequirements,
} from "@/db/schema"
import { requireApiAuth } from "@/lib/api-auth"
import { getCached, invalidateCache } from "@/lib/db/cache"
import { parsePagination } from "@/lib/db/pagination"

const CONSTRUCTION_TTL_MS = 60 * 1000

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const compact = searchParams.get("compact") === "1"
    const authResult = await requireApiAuth(
      request,
      compact
        ? ["construction:read", "manufacturing:read"]
        : "construction:read"
    )
    if (!authResult.ok) return authResult.response

    const { limit, offset } = parsePagination(request.url)
    const statusParam = searchParams.get("status")
    const statusFilter =
      statusParam === "active" || statusParam === "completed"
        ? statusParam
        : null
    const cacheKey = `construction:${compact ? "compact" : "full"}:${statusFilter ?? "all"}:${limit}:${offset}`

    const payload = await getCached(cacheKey, CONSTRUCTION_TTL_MS, async () => {
      const db = getDb()

      if (compact) {
        const projectsBase = db
          .select({
            id: constructionProjects.id,
            name: constructionProjects.name,
            status: constructionProjects.status,
          })
          .from(constructionProjects)

        const projects = statusFilter
          ? await projectsBase
              .where(eq(constructionProjects.status, statusFilter))
              .orderBy(desc(constructionProjects.createdAt))
              .limit(limit)
              .offset(offset)
          : await projectsBase
              .orderBy(desc(constructionProjects.createdAt))
              .limit(limit)
              .offset(offset)

        const projectIds = projects.map((p) => p.id)
        const requirements =
          projectIds.length > 0
            ? await db
                .select({
                  projectId: projectBrickRequirements.projectId,
                  brickType: projectBrickRequirements.brickType,
                })
                .from(projectBrickRequirements)
                .where(inArray(projectBrickRequirements.projectId, projectIds))
            : []

        const reqsByProject = new Map<
          string,
          Array<{ brickType: string }>
        >()
        for (const req of requirements) {
          const list = reqsByProject.get(req.projectId) ?? []
          list.push({ brickType: req.brickType })
          reqsByProject.set(req.projectId, list)
        }

        return {
          projects: projects.map((p) => ({
            ...p,
            brickRequirements: reqsByProject.get(p.id) ?? [],
          })),
          tokens: [],
          pagination: { limit, offset },
        }
      }

      const [projects, tokens] = await Promise.all([
        db
          .select({
            id: constructionProjects.id,
            name: constructionProjects.name,
            ownerName: constructionProjects.ownerName,
            ownerNumber: constructionProjects.ownerNumber,
            address: constructionProjects.address,
            gmapLocation: constructionProjects.gmapLocation,
            roundTripKm: constructionProjects.roundTripKm,
            status: constructionProjects.status,
            labourWagePerDay: constructionProjects.labourWagePerDay,
            bricklayingRatePerBrick:
              constructionProjects.bricklayingRatePerBrick,
            createdAt: constructionProjects.createdAt,
          })
          .from(constructionProjects)
          .orderBy(desc(constructionProjects.createdAt))
          .limit(limit)
          .offset(offset),
        db
          .select({
            id: masonBricklayingTokens.id,
            projectId: masonBricklayingTokens.projectId,
            workDate: masonBricklayingTokens.workDate,
            masonName: masonBricklayingTokens.masonName,
            floorSection: masonBricklayingTokens.floorSection,
            brickType: masonBricklayingTokens.brickType,
            quantity: masonBricklayingTokens.quantity,
            ratePerBrick: masonBricklayingTokens.ratePerBrick,
            totalAmount: masonBricklayingTokens.totalAmount,
            approvalStatus: masonBricklayingTokens.approvalStatus,
            notes: masonBricklayingTokens.notes,
          })
          .from(masonBricklayingTokens)
          .orderBy(
            desc(masonBricklayingTokens.workDate),
            desc(masonBricklayingTokens.createdAt)
          )
          .limit(limit)
          .offset(offset),
      ])

      const projectIds = projects.map((p) => p.id)
      const requirements =
        projectIds.length > 0
          ? await db
              .select({
                id: projectBrickRequirements.id,
                projectId: projectBrickRequirements.projectId,
                brickType: projectBrickRequirements.brickType,
                totalRequiredBricks:
                  projectBrickRequirements.totalRequiredBricks,
                brickCost: projectBrickRequirements.brickCost,
              })
              .from(projectBrickRequirements)
              .where(inArray(projectBrickRequirements.projectId, projectIds))
          : []

      const reqsByProject = new Map<
        string,
        Array<(typeof requirements)[number]>
      >()
      for (const req of requirements) {
        const list = reqsByProject.get(req.projectId) ?? []
        list.push(req)
        reqsByProject.set(req.projectId, list)
      }

      return {
        projects: projects.map((p) => ({
          ...p,
          createdAt: p.createdAt.toISOString(),
          brickRequirements: reqsByProject.get(p.id) ?? [],
        })),
        tokens,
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
      error instanceof Error
        ? error.message
        : "Failed to load construction data."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const authResult = await requireApiAuth(request, [
      "construction:write",
      "construction:submit_tokens",
    ])
    if (!authResult.ok) return authResult.response

    const body = (await request.json()) as Record<string, unknown>
    const kind = body?.kind
    const db = getDb()
    const now = new Date()

    if (kind === "project") {
      const name = String(body.name ?? "").trim()
      const ownerName = String(body.ownerName ?? "").trim()
      const ownerNumber = String(body.ownerNumber ?? "").trim()
      const address = String(body.address ?? "").trim()
      const gmapLocation = body.gmapLocation
        ? String(body.gmapLocation).trim()
        : null
      const roundTripKm = Number(body.roundTripKm ?? 0)
      const status =
        body.status === "on_hold" ||
        body.status === "completed" ||
        body.status === "archived"
          ? body.status
          : "active"
      const labourWagePerDay = Number(body.labourWagePerDay ?? 0)
      const bricklayingRatePerBrick = Number(body.bricklayingRatePerBrick ?? 0)
      const rawReqs = Array.isArray(body.brickRequirements)
        ? body.brickRequirements
        : []

      if (!name || !ownerName || !ownerNumber || !address) {
        return NextResponse.json(
          {
            error:
              "Project name, owner name, owner number, and address are required.",
          },
          { status: 400 }
        )
      }

      const projectId = crypto.randomUUID()
      const [created] = await db
        .insert(constructionProjects)
        .values({
          id: projectId,
          name,
          ownerName,
          ownerNumber,
          address,
          gmapLocation,
          roundTripKm:
            Number.isFinite(roundTripKm) && roundTripKm >= 0 ? roundTripKm : 0,
          status,
          labourWagePerDay: Number.isFinite(labourWagePerDay)
            ? labourWagePerDay
            : 0,
          bricklayingRatePerBrick: Number.isFinite(bricklayingRatePerBrick)
            ? bricklayingRatePerBrick
            : 0,
          createdAt: now,
          updatedAt: now,
        })
        .returning()

      const insertedReqs = []
      for (const req of rawReqs) {
        const r = req as Record<string, unknown>
        const brickType = String(r.brickType ?? "").trim()
        const totalRequiredBricks = Number(r.totalRequiredBricks)
        const brickCost = Number(r.brickCost)
        if (
          brickType &&
          Number.isFinite(totalRequiredBricks) &&
          totalRequiredBricks > 0 &&
          Number.isFinite(brickCost) &&
          brickCost >= 0
        ) {
          const [reqRow] = await db
            .insert(projectBrickRequirements)
            .values({
              id: crypto.randomUUID(),
              projectId,
              brickType,
              totalRequiredBricks,
              brickCost,
              createdAt: now,
            })
            .returning()
          insertedReqs.push(reqRow)
        }
      }

      invalidateCache("construction:")
      return NextResponse.json(
        {
          project: {
            ...created,
            createdAt: created.createdAt.toISOString(),
            brickRequirements: insertedReqs,
          },
        },
        { status: 201 }
      )
    }

    if (kind === "mason_token") {
      const projectId = String(body.projectId ?? "").trim()
      const workDate = String(body.workDate ?? "").trim()
      const masonName = String(body.masonName ?? "").trim()
      const floorSection = String(body.floorSection ?? "").trim()
      const brickType = String(body.brickType ?? "").trim()
      const quantity = Number(body.quantity)
      const ratePerBrick = Number(body.ratePerBrick)
      const notes = body.notes ? String(body.notes).trim() : null

      if (
        !projectId ||
        !workDate ||
        !masonName ||
        !floorSection ||
        !brickType ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(ratePerBrick) ||
        ratePerBrick < 0
      ) {
        return NextResponse.json(
          {
            error:
              "Project, date, mason name, floor section, brick type, quantity, and rate are required.",
          },
          { status: 400 }
        )
      }

      const totalAmount = Math.round(quantity * ratePerBrick * 100) / 100
      const [created] = await db
        .insert(masonBricklayingTokens)
        .values({
          id: crypto.randomUUID(),
          projectId,
          workDate,
          masonName,
          floorSection,
          brickType,
          quantity,
          ratePerBrick,
          totalAmount,
          approvalStatus: "pending",
          notes,
          createdAt: now,
        })
        .returning()

      invalidateCache("construction:")
      return NextResponse.json({ token: created }, { status: 201 })
    }

    return NextResponse.json(
      { error: "Invalid construction kind." },
      { status: 400 }
    )
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to save construction record."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "construction:write")
    if (!authResult.ok) return authResult.response

    const body = (await request.json()) as Record<string, unknown>
    const kind = body?.kind
    const id = String(body?.id ?? "").trim()
    if (!id) {
      return NextResponse.json({ error: "id is required." }, { status: 400 })
    }

    const db = getDb()

    if (kind === "token_approval") {
      const approvalStatus = body.approvalStatus
      if (
        approvalStatus !== "pending" &&
        approvalStatus !== "approved" &&
        approvalStatus !== "rejected"
      ) {
        return NextResponse.json(
          { error: "Invalid approvalStatus." },
          { status: 400 }
        )
      }

      const [updated] = await db
        .update(masonBricklayingTokens)
        .set({ approvalStatus })
        .where(eq(masonBricklayingTokens.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json({ error: "Token not found." }, { status: 404 })
      }

      invalidateCache("construction:")
      return NextResponse.json({ token: updated })
    }

    if (kind === "project_status") {
      const status = body.status
      if (
        status !== "active" &&
        status !== "on_hold" &&
        status !== "completed" &&
        status !== "archived"
      ) {
        return NextResponse.json({ error: "Invalid status." }, { status: 400 })
      }

      const [updated] = await db
        .update(constructionProjects)
        .set({ status, updatedAt: new Date() })
        .where(eq(constructionProjects.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json(
          { error: "Project not found." },
          { status: 404 }
        )
      }

      invalidateCache("construction:")
      return NextResponse.json({ project: updated })
    }

    if (kind === "project") {
      const name = String(body.name ?? "").trim()
      const ownerName = String(body.ownerName ?? "").trim()
      const ownerNumber = String(body.ownerNumber ?? "").trim()
      const address = String(body.address ?? "").trim()
      const gmapLocation = body.gmapLocation
        ? String(body.gmapLocation).trim()
        : null
      const roundTripKm = Number(body.roundTripKm ?? 0)
      const status =
        body.status === "on_hold" ||
        body.status === "completed" ||
        body.status === "archived"
          ? body.status
          : "active"
      const labourWagePerDay = Number(body.labourWagePerDay ?? 0)
      const rawReqs = Array.isArray(body.brickRequirements)
        ? body.brickRequirements
        : []

      if (!name || !ownerName || !ownerNumber || !address) {
        return NextResponse.json(
          { error: "Project name, owner, number, and address are required." },
          { status: 400 }
        )
      }

      const [updated] = await db
        .update(constructionProjects)
        .set({
          name,
          ownerName,
          ownerNumber,
          address,
          gmapLocation,
          roundTripKm:
            Number.isFinite(roundTripKm) && roundTripKm >= 0 ? roundTripKm : 0,
          status,
          labourWagePerDay: Number.isFinite(labourWagePerDay)
            ? labourWagePerDay
            : 0,
          updatedAt: new Date(),
        })
        .where(eq(constructionProjects.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json(
          { error: "Project not found." },
          { status: 404 }
        )
      }

      await db
        .delete(projectBrickRequirements)
        .where(eq(projectBrickRequirements.projectId, id))

      const insertedReqs = []
      const now = new Date()
      for (const req of rawReqs) {
        const r = req as Record<string, unknown>
        const brickType = String(r.brickType ?? "").trim()
        const totalRequiredBricks = Number(r.totalRequiredBricks)
        const brickCost = Number(r.brickCost)
        if (
          brickType &&
          Number.isFinite(totalRequiredBricks) &&
          totalRequiredBricks > 0 &&
          Number.isFinite(brickCost) &&
          brickCost >= 0
        ) {
          const [reqRow] = await db
            .insert(projectBrickRequirements)
            .values({
              id: crypto.randomUUID(),
              projectId: id,
              brickType,
              totalRequiredBricks,
              brickCost,
              createdAt: now,
            })
            .returning()
          insertedReqs.push(reqRow)
        }
      }

      invalidateCache("construction:")
      return NextResponse.json({
        project: {
          ...updated,
          createdAt: updated.createdAt.toISOString(),
          brickRequirements: insertedReqs,
        },
      })
    }

    if (kind === "mason_token") {
      const projectId = String(body.projectId ?? "").trim()
      const workDate = String(body.workDate ?? "").trim()
      const masonName = String(body.masonName ?? "").trim()
      const floorSection = String(body.floorSection ?? "").trim()
      const brickType = String(body.brickType ?? "").trim()
      const quantity = Number(body.quantity)
      const ratePerBrick = Number(body.ratePerBrick)
      const notes = body.notes ? String(body.notes).trim() : null

      if (
        !projectId ||
        !workDate ||
        !masonName ||
        !floorSection ||
        !brickType ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(ratePerBrick) ||
        ratePerBrick < 0
      ) {
        return NextResponse.json(
          { error: "Valid mason token fields are required." },
          { status: 400 }
        )
      }

      const totalAmount = Math.round(quantity * ratePerBrick * 100) / 100
      const [updated] = await db
        .update(masonBricklayingTokens)
        .set({
          projectId,
          workDate,
          masonName,
          floorSection,
          brickType,
          quantity,
          ratePerBrick,
          totalAmount,
          notes,
        })
        .where(eq(masonBricklayingTokens.id, id))
        .returning()

      if (!updated) {
        return NextResponse.json({ error: "Token not found." }, { status: 404 })
      }

      invalidateCache("construction:")
      return NextResponse.json({ token: updated })
    }

    return NextResponse.json({ error: "Invalid patch kind." }, { status: 400 })
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to update construction record."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const authResult = await requireApiAuth(request, "construction:write")
    if (!authResult.ok) return authResult.response

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    const kind = searchParams.get("kind")

    if (!id || (kind !== "project" && kind !== "mason_token")) {
      return NextResponse.json(
        { error: "Valid id and kind are required." },
        { status: 400 }
      )
    }

    const db = getDb()
    if (kind === "project") {
      await db
        .delete(constructionProjects)
        .where(eq(constructionProjects.id, id))
    } else {
      await db
        .delete(masonBricklayingTokens)
        .where(eq(masonBricklayingTokens.id, id))
    }

    invalidateCache("construction:")
    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to delete construction record."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
