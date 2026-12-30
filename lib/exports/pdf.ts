import { PDFDocument, StandardFonts, rgb } from "pdf-lib"

import type { ExportLineItem } from "./xlsx"

/**
 * Generates a formatted Project PDF report using `pdf-lib` (Cloudflare Workers–compatible).
 */
export async function generateProjectPdf(params: {
  projectCode: string
  projectName: string
  clientName: string
  generatedAt?: string
  items: readonly ExportLineItem[]
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  const pageWidth = 595.28
  const pageHeight = 841.89
  const margin = 44

  let page = pdfDoc.addPage([pageWidth, pageHeight])
  let y = pageHeight - margin

  const drawText = (
    text: string,
    x: number,
    yPos: number,
    options?: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb> }
  ) => {
    page.drawText(text, {
      x,
      y: yPos,
      size: options?.size ?? 10,
      font: options?.bold ? fontBold : fontRegular,
      color: options?.color ?? rgb(0.09, 0.09, 0.11),
    })
  }

  // Header
  drawText("ATL DESK — PROJECT REPORT", margin, y, { size: 16, bold: true })
  y -= 20
  drawText(`Project: ${params.projectName} (${params.projectCode})`, margin, y, {
    size: 11,
    bold: true,
  })
  y -= 15
  drawText(`Client: ${params.clientName}`, margin, y, { size: 10 })
  y -= 14
  drawText(
    `Generated: ${params.generatedAt ?? new Date().toISOString().slice(0, 10)}`,
    margin,
    y,
    { size: 9, color: rgb(0.45, 0.45, 0.48) }
  )
  y -= 24

  // Table header
  const drawTableHeader = () => {
    drawText("Date", margin, y, { size: 9, bold: true })
    drawText("Category", margin + 72, y, { size: 9, bold: true })
    drawText("Description", margin + 152, y, { size: 9, bold: true })
    drawText("Qty", margin + 356, y, { size: 9, bold: true })
    drawText("Unit", margin + 400, y, { size: 9, bold: true })
    drawText("Total", margin + 458, y, { size: 9, bold: true })
    y -= 8
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.75,
      color: rgb(0.8, 0.8, 0.82),
    })
    y -= 14
  }

  drawTableHeader()

  let grandTotal = 0
  for (const item of params.items) {
    if (y < margin + 50) {
      page = pdfDoc.addPage([pageWidth, pageHeight])
      y = pageHeight - margin
      drawTableHeader()
    }

    grandTotal += item.totalAmount
    drawText(item.date.slice(0, 10), margin, y, { size: 9 })
    drawText(item.category.slice(0, 14), margin + 72, y, { size: 9 })
    drawText(item.description.slice(0, 36), margin + 152, y, { size: 9 })
    drawText(String(item.quantity), margin + 356, y, { size: 9 })
    drawText(item.unitCost.toFixed(2), margin + 400, y, { size: 9 })
    drawText(item.totalAmount.toFixed(2), margin + 458, y, { size: 9 })
    y -= 16
  }

  y -= 6
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1,
    color: rgb(0.2, 0.2, 0.22),
  })
  y -= 18
  drawText(`Grand Total: ${grandTotal.toFixed(2)}`, margin + 380, y, {
    size: 11,
    bold: true,
  })

  return pdfDoc.save()
}
