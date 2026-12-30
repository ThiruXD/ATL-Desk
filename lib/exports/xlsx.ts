import * as XLSX from "xlsx"

export interface ExportLineItem {
  date: string
  category: string
  description: string
  quantity: number
  unitCost: number
  totalAmount: number
}

/**
 * Generates an `.xlsx` workbook buffer with an explicit `SUM` formula row for calculated totals.
 */
export function generateProjectWorkbook(params: {
  sheetName?: string
  items: readonly ExportLineItem[]
}): Uint8Array {
  const sheetName = (params.sheetName ?? "Entries").slice(0, 31)
  const headers = [
    "Date",
    "Category",
    "Description",
    "Quantity",
    "Unit Cost",
    "Total Amount",
  ]

  const dataRows = params.items.map((item) => [
    item.date,
    item.category,
    item.description,
    item.quantity,
    item.unitCost,
    item.totalAmount,
  ])

  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...dataRows])

  // Append a calculated Totals row using Excel SUM formulas
  const firstDataRow = 2
  const lastDataRow = dataRows.length + 1
  const totalsRowIndex = lastDataRow + 1

  XLSX.utils.sheet_add_aoa(
    worksheet,
    [
      [
        "TOTAL",
        "",
        "",
        dataRows.length > 0
          ? { f: `SUM(D${firstDataRow}:D${lastDataRow})`, t: "n" }
          : 0,
        "",
        dataRows.length > 0
          ? { f: `SUM(F${firstDataRow}:F${lastDataRow})`, t: "n" }
          : 0,
      ],
    ],
    { origin: `A${totalsRowIndex}` }
  )

  worksheet["!cols"] = [
    { wch: 14 },
    { wch: 18 },
    { wch: 36 },
    { wch: 12 },
    { wch: 14 },
    { wch: 16 },
  ]

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName)

  const buffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" })
  return new Uint8Array(buffer)
}
