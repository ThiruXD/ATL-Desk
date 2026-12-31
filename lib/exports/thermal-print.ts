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
 * compact thermal printer markup (`<BAF>Content`) without QR codes.
 */
export function buildBluetoothThermalString(
  records: readonly ThermalRecord[]
): string {
  const lines: string[] = ["<112>ATL DESK", "<010>----------------"]

  records.forEach((record, index) => {
    lines.push(`<110>${record.title}`)
    for (const field of record.fields) {
      lines.push(`<000>${field.label}:${field.value}`)
    }
    if (index < records.length - 1) {
      lines.push("<010>----------------")
    }
  })

  return lines.join("\n")
}

/**
 * Opens a compact printable slip window for one or more records
 * (compatible with standard and 58mm/80mm thermal printers).
 */
export function printRecordsSlip(
  title: string,
  records: readonly ThermalRecord[]
): void {
  const win = window.open("", "_blank", "width=380,height=640")
  if (!win) return

  const sectionsHtml = records
    .map((rec) => {
      const rowsHtml = rec.fields
        .map(
          (f) =>
            `<tr><td style="padding:2px 4px;border-bottom:1px dashed #d4d4d8;color:#52525b;">${f.label}</td><td style="padding:2px 4px;border-bottom:1px dashed #d4d4d8;text-align:right;">${f.value}</td></tr>`
        )
        .join("")

      return `
        <section style="margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #18181b;">
          <h2 style="font-size:12px;margin:0 0 4px;font-weight:700;">${rec.title}</h2>
          <table style="width:100%;border-collapse:collapse;font-size:11px;line-height:1.25;">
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
      body { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; padding: 8px; color: #09090b; max-width: 320px; margin: 0 auto; }
      header { text-align: center; margin-bottom: 8px; border-bottom: 1px solid #09090b; padding-bottom: 4px; }
      h1 { font-size: 14px; margin: 0; }
      @media print { body { padding: 0; } }
    </style>
  </head>
  <body>
    <header>
      <h1>ATL DESK</h1>
    </header>
    ${sectionsHtml}
  </body>
</html>`)
  win.document.close()
  win.focus()
  win.print()
}
