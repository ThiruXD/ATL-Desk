export interface ThermalPrintData {
  tokenId: string
  tokenType: "Manufacturing" | "Loading" | "Duty" | "Construction"
  date: string
  details: Record<string, string | number>
  amount: number
  companyName?: string
}

export interface ThermalField {
  label: string
  value: string
}

export interface ThermalRecord {
  title: string
  fields: readonly ThermalField[]
}

type TextAlign = 0 | 1 | 2
type TextBold = 0 | 1
type TextFormat = 0 | 1 | 2 | 3

function formatText(
  content: string,
  bold: TextBold = 0,
  align: TextAlign = 0,
  format: TextFormat = 0
): string {
  return `<${bold}${align}${format}>${content}`
}

function createDivider(): string {
  return formatText("--------------------------------", 0, 1, 0)
}

function createDottedDivider(): string {
  return formatText("- - - - - - - - - - - - - - - -", 0, 1, 0)
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const

function formatTokenDate(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim())
  if (match) {
    const year = match[1]
    const monthIdx = Number(match[2]) - 1
    const day = match[3]
    const month = SHORT_MONTHS[monthIdx]
    if (month) return `${day} ${month} ${year}`
  }
  const parsed = new Date(dateStr)
  if (!Number.isNaN(parsed.getTime())) {
    const day = String(parsed.getDate()).padStart(2, "0")
    const month = SHORT_MONTHS[parsed.getMonth()]
    return `${day} ${month} ${parsed.getFullYear()}`
  }
  return dateStr
}

function formatPrintedDate(date: Date = new Date()): string {
  const day = String(date.getDate()).padStart(2, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const year = date.getFullYear()
  return `${day}/${month}/${year}`
}

export function generateThermalPrintString(data: ThermalPrintData): string {
  const companyName = data.companyName || "ATL ENTERPRISES"
  let printStr = ""

  printStr += formatText(companyName, 1, 1, 2)
  printStr += formatText("ATL Desk CRM/ERP", 0, 1, 0)
  printStr += createDivider()

  printStr += formatText(data.tokenId, 1, 1, 1)
  printStr += formatText(`[ ${data.tokenType.toUpperCase()} ]`, 1, 1, 0)
  printStr += formatText(`Date: ${formatTokenDate(data.date)}`, 0, 1, 0)
  printStr += createDottedDivider()

  Object.entries(data.details).forEach(([key, value]) => {
    const formattedValue =
      typeof value === "number" ? value.toLocaleString("en-IN") : value
    printStr += formatText(`${key}: ${formattedValue}`, 0, 0, 0)
  })

  if (data.amount > 0) {
    printStr += createDivider()
    printStr += formatText("BRICK QUANTITY", 1, 1, 0)
    printStr += formatText(`${data.amount.toLocaleString("en-IN")} Bricks`, 1, 1, 2)
  }
  printStr += createDottedDivider()

  printStr += formatText("Thank you for your work!", 0, 1, 0)
  printStr += formatText(`Printed: ${formatPrintedDate()}`, 0, 1, 0)

  return printStr
}

export function generateThermalPrintBatch(
  items: readonly ThermalPrintData[]
): string {
  return items.map((item) => generateThermalPrintString(item)).join("")
}

export function isAndroid(): boolean {
  if (typeof navigator === "undefined") return false
  return /android/i.test(navigator.userAgent)
}

export function isBluetoothPrintAppInstalled(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!isAndroid()) {
      resolve(false)
      return
    }
    resolve(true)
  })
}

export function openBluetoothPrintApp(printString: string): boolean {
  if (!isAndroid()) {
    return false
  }

  try {
    const encodedData = encodeURIComponent(printString)
    const intentUrl = `intent://print?data=${encodedData}#Intent;scheme=bluetoothprint;package=mate.bluetoothprint;S.browser_fallback_url=https://play.google.com/store/apps/details?id=mate.bluetoothprint;end`

    window.location.href = intentUrl
    return true
  } catch (error) {
    console.error("Failed to open Bluetooth Print app:", error)
    return false
  }
}

export function shareToBluetoothPrint(printString: string): boolean {
  if (!isAndroid()) {
    return false
  }

  try {
    if (navigator.share) {
      navigator
        .share({
          text: printString,
        })
        .catch(console.error)
      return true
    }

    const intentUrl = `intent:#Intent;action=android.intent.action.SEND;type=text/plain;S.android.intent.extra.TEXT=${encodeURIComponent(printString)};package=mate.bluetoothprint;S.browser_fallback_url=https://play.google.com/store/apps/details?id=mate.bluetoothprint;end`

    window.location.href = intentUrl
    return true
  } catch (error) {
    console.error("Failed to share to Bluetooth Print app:", error)
    return false
  }
}

export function printViaThermal(data: ThermalPrintData): {
  success: boolean
  method: "bluetooth" | "browser" | "none"
} {
  const printString = generateThermalPrintString(data)

  if (isAndroid()) {
    const success = shareToBluetoothPrint(printString)
    if (success) {
      return { success: true, method: "bluetooth" }
    }
  }

  return { success: false, method: "none" }
}

export function copyPrintDataToClipboard(
  data: ThermalPrintData
): Promise<boolean> {
  const printString = generateThermalPrintString(data)

  if (navigator.clipboard) {
    return navigator.clipboard
      .writeText(printString)
      .then(() => true)
      .catch(() => false)
  }

  return Promise.resolve(false)
}

/**
 * Opens a compact printable slip window for one or more records.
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
      <h1>ATL ENTERPRISES</h1>
    </header>
    ${sectionsHtml}
  </body>
</html>`)
  win.document.close()
  win.focus()
  win.print()
}
