import { and, lte } from "drizzle-orm"

import { getDb } from "@/db"
import { exportArchives, fieldEntries } from "@/db/schema"
import { generateCsv } from "@/lib/exports/csv"
import { uploadToB2 } from "@/lib/storage/b2"

/**
 * Archives old `field_entries` rows (on or before `cutoffDate`) to Backblaze B2
 * as a CSV backup, records the archive in `export_archives`, and purges the raw
 * rows from Turso to keep database storage within the free tier.
 */
export async function archiveAndPurgeFieldEntries(params: {
  cutoffDate: Date
  createdById?: string
}): Promise<{ archivedCount: number; b2Key: string | null }> {
  const db = getDb()

  const rows = await db
    .select({
      id: fieldEntries.id,
      projectId: fieldEntries.projectId,
      userId: fieldEntries.userId,
      category: fieldEntries.category,
      description: fieldEntries.description,
      quantity: fieldEntries.quantity,
      unitCost: fieldEntries.unitCost,
      totalAmount: fieldEntries.totalAmount,
      entryDate: fieldEntries.entryDate,
    })
    .from(fieldEntries)
    .where(lte(fieldEntries.entryDate, params.cutoffDate))

  if (rows.length === 0) {
    return { archivedCount: 0, b2Key: null }
  }

  const csv = generateCsv(
    [
      "ID",
      "Project ID",
      "User ID",
      "Category",
      "Description",
      "Quantity",
      "Unit Cost",
      "Total Amount",
      "Entry Date",
    ],
    rows.map((r) => [
      r.id,
      r.projectId,
      r.userId,
      r.category,
      r.description,
      r.quantity,
      r.unitCost,
      r.totalAmount,
      r.entryDate.toISOString(),
    ])
  )

  const stamp = params.cutoffDate.toISOString().slice(0, 10)
  const b2Key = `archives/field-entries/cutoff-${stamp}-${crypto.randomUUID()}.csv`

  await uploadToB2({
    key: b2Key,
    body: csv,
    contentType: "text/csv; charset=utf-8",
  })

  await db.insert(exportArchives).values({
    id: crypto.randomUUID(),
    projectId: null,
    format: "csv",
    b2Key,
    rowCount: rows.length,
    rowsCleared: true,
    createdById: params.createdById ?? null,
    createdAt: new Date(),
  })

  await db
    .delete(fieldEntries)
    .where(and(lte(fieldEntries.entryDate, params.cutoffDate)))

  return { archivedCount: rows.length, b2Key }
}
