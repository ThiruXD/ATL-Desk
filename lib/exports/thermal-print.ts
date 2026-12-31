export interface ThermalField {
  label: string
  value: string
}

export interface ThermalRecord {
  title: string
  fields: readonly ThermalField[]
  qrValue?: string
}

/**
 * Formats one or more records using Mate Technologies' `mate.bluetoothprint`
 * thermal printer markup (`<BAF>Content` and `<QR>A#S#Value`).
 */
export function buildBluetoothThermalString(
  records: readonly ThermalRecord[]
): string {
  const lines: string[] = [
    "<112>ATL DESK",
    "<010>ERP & Field Ops",
    "<010>--------------------------------",
  ]

  records.forEach((record, index) => {
    lines.push(`<110>${record.title}`)
    for (const field of record.fields) {
      lines.push(`<000>${field.label}: ${field.value}`)
    }
    if (record.qrValue) {
      lines.push(`<QR>1#40#${record.qrValue}`)
    }
    if (index < records.length - 1) {
      lines.push("<010>--------------------------------")
    }
  })

  lines.push("<010>--------------------------------")
  lines.push("<010>Printed via ATL Desk")
  return lines.join("\n")
}

/**
 * Opens a clean printable window for one or more records (compatible with
 * standard and 58mm/80mm thermal printers).
 */
export function printRecordsSlip(
  title: string,
  records: readonly ThermalRecord[]
): void {
  const win = window.open("", "_blank", "width=420,height=720")
  if (!win) return

  const sectionsHtml = records
    .map((rec) => {
      const rowsHtml = rec.fields
        .map(
          (f) =>
            `<tr><td style="padding:5px 8px;border-bottom:1px dashed #d4d4d8;color:#52525b;font-weight:500;">${f.label}</td><td style="padding:5px 8px;border-bottom:1px dashed #d4d4d8;text-align:right;">${f.value}</td></tr>`
        )
        .join("")

      return `
        <section style="margin-bottom:16px;padding-bottom:12px;border-bottom:2px solid #18181b;">
          <h2 style="font-size:14px;margin:0 0 8px;font-weight:700;">${rec.title}</h2>
          <table style="width:100%;border-collapse:collapse;font-size:12px;">
            <tbody>${rowsHtml}</tbody>
          </table>
        </section>
      `
    })
    .join("")

  win.document.write(`<!doctype html>
<html>
  <head>
    <title>${title}</title>
    <style>
      body { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; padding: 16px; color: #09090b; max-width: 360px; margin: 0 auto; }
      header { text-align: center; margin-bottom: 14px; border-bottom: 2px solid #09090b; padding-bottom: 8px; }
      h1 { font-size: 16px; margin: 0; }
      p { font-size: 11px; margin: 2px 0 0; color: #52525b; }
      @media print { body { padding: 0; } }
    </style>
  </head>
  <body>
    <header>
      <h1>ATL DESK</h1>
      <p>${title}</p>
    </header>
    ${sectionsHtml}
  </body>
</html>`)
  win.document.close()
  win.focus()
  win.print()
}
