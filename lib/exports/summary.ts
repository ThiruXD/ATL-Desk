export interface ExportSummaryColumn {
  index: number
  header: string
  kind: "money" | "quantity" | "count"
}

export interface ExportCategoryBreakdownRow {
  category: string
  value: string
  count: number
  totals: Record<string, number>
}

export interface ExportSummary {
  totalRecords: number
  summableColumns: ExportSummaryColumn[]
  overallTotals: Record<string, number>
  breakdowns: ExportCategoryBreakdownRow[]
}

const NON_SUMMABLE_RE = /\b(rate|unit|per|id|phone|number|date|mileage|km)\b/i
const MONEY_RE = /\b(total|amount|payout|wage|cost|billing|commission)\b/i
const QUANTITY_RE = /\b(qty|quantity|brick|bricks|pcs|tons|bags|required)\b/i
const COUNT_RE = /\b(load|loads|count|cement|days)\b/i

const CATEGORY_HEADER_RE =
  /\b(brick\s*type|type|load\s*type|role|shift|project|destination|category|status|approval|settlement|unload|work\s*type|factory|vehicle|driver)\b/i

/**
 * Parses a formatted table cell (e.g. "1,250.00", "500 pcs", "2 loads") into a number.
 */
export function parseNumericCell(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null
  }
  if (raw === null || raw === undefined) return null
  const text = String(raw).trim()
  if (!text || text === "—" || text === "-") return null
  const cleaned = text
    .replace(/,/g, "")
    .replace(/\s*(pcs|bricks|loads?|bags?|tons?|km\/l|km|days?)$/i, "")
    .replace(/^[₹$€£]\s*/, "")
    .trim()
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null
  const num = Number(cleaned)
  return Number.isFinite(num) ? num : null
}

/**
 * Formats a summary number according to its column kind.
 */
export function formatSummaryNumber(
  value: number,
  kind: "money" | "quantity" | "count"
): string {
  if (kind === "money") {
    return `₹${value.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`
  }
  return value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })
}

/**
 * Computes overall totals (money, bricks, loads, tokens) and category/type-wise
 * breakdowns from tabular export headers and rows.
 */
export function buildExportSummary(
  headers: readonly string[],
  rows: readonly (readonly unknown[])[]
): ExportSummary {
  const summableColumns: ExportSummaryColumn[] = []
  const categoryIndices: number[] = []

  headers.forEach((header, index) => {
    if (!NON_SUMMABLE_RE.test(header)) {
      if (MONEY_RE.test(header)) {
        summableColumns.push({ index, header, kind: "money" })
      } else if (QUANTITY_RE.test(header)) {
        summableColumns.push({ index, header, kind: "quantity" })
      } else if (COUNT_RE.test(header)) {
        summableColumns.push({ index, header, kind: "count" })
      }
    }

    if (CATEGORY_HEADER_RE.test(header) && categoryIndices.length < 3) {
      categoryIndices.push(index)
    }
  })

  const overallTotals: Record<string, number> = {}
  for (const col of summableColumns) {
    overallTotals[col.header] = 0
  }

  for (const row of rows) {
    for (const col of summableColumns) {
      const val = parseNumericCell(row[col.index])
      if (val !== null) {
        overallTotals[col.header] =
          Math.round((overallTotals[col.header] + val) * 100) / 100
      }
    }
  }

  const breakdowns: ExportCategoryBreakdownRow[] = []
  for (const catIdx of categoryIndices) {
    const category = headers[catIdx]
    const groups = new Map<
      string,
      { count: number; totals: Record<string, number> }
    >()

    for (const row of rows) {
      const rawVal = row[catIdx]
      const value =
        rawVal !== null && rawVal !== undefined && String(rawVal).trim() !== ""
          ? String(rawVal).trim()
          : "—"

      let group = groups.get(value)
      if (!group) {
        group = { count: 0, totals: {} }
        for (const col of summableColumns) {
          group.totals[col.header] = 0
        }
        groups.set(value, group)
      }
      group.count += 1
      for (const col of summableColumns) {
        const num = parseNumericCell(row[col.index])
        if (num !== null) {
          group.totals[col.header] =
            Math.round((group.totals[col.header] + num) * 100) / 100
        }
      }
    }

    for (const [value, group] of groups.entries()) {
      breakdowns.push({
        category,
        value,
        count: group.count,
        totals: group.totals,
      })
    }
  }

  return {
    totalRecords: rows.length,
    summableColumns,
    overallTotals,
    breakdowns,
  }
}

/**
 * Converts an ExportSummary into tabular rows suitable for CSV and XLSX summary sheets.
 */
export function buildSummaryAoa(summary: ExportSummary): unknown[][] {
  const aoa: unknown[][] = []

  aoa.push(["OVERALL SUMMARY"])
  aoa.push(["Metric", "Total"])
  aoa.push(["Total Records / Tokens", summary.totalRecords])
  for (const col of summary.summableColumns) {
    aoa.push([
      col.header,
      formatSummaryNumber(summary.overallTotals[col.header] ?? 0, col.kind),
    ])
  }

  if (summary.breakdowns.length > 0) {
    aoa.push([])
    aoa.push(["CATEGORY / TYPE-WISE BREAKDOWN"])
    aoa.push([
      "Category",
      "Type / Value",
      "Tokens / Count",
      ...summary.summableColumns.map((c) => c.header),
    ])
    for (const item of summary.breakdowns) {
      aoa.push([
        item.category,
        item.value,
        item.count,
        ...summary.summableColumns.map((c) =>
          formatSummaryNumber(item.totals[c.header] ?? 0, c.kind)
        ),
      ])
    }
  }

  return aoa
}
