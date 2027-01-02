"use client"

import * as React from "react"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  FileSpreadsheetIcon,
  FilterIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PrinterIcon,
  Share2Icon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import * as XLSX from "xlsx"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { generateCsv } from "@/lib/exports/csv"
import {
  buildExportSummary,
  buildSummaryAoa,
  parseNumericCell,
} from "@/lib/exports/summary"
import {
  generateThermalPrintBatch,
  isAndroid,
  printRecordsSlip,
  shareToBluetoothPrint,
  type ThermalPrintData,
  type ThermalRecord,
} from "@/lib/exports/thermal-print"
import { cn } from "@/lib/utils"

export interface DataTableColumn<T> {
  id: string
  header: string
  cell: (row: T) => React.ReactNode
  sortValue?: (row: T) => string | number
  filterValue?: (row: T) => string
  className?: string
  headerClassName?: string
}

export interface DataTableDetailField {
  label: string
  value: string
}

export interface DataTableExtraAction {
  label: string
  icon?: React.ReactNode
  onClick: () => void
}

interface DataTableProps<T> {
  data: readonly T[]
  columns: readonly DataTableColumn<T>[]
  getRowId: (row: T) => string
  /** Optional YYYY-MM-DD extractor used by the Calendar date-range filter. */
  getDateValue?: (row: T) => string
  filterOptions?: readonly { value: string; label: string }[]
  getFilterCategory?: (row: T) => string
  labourOptions?: readonly { value: string; label: string }[]
  getLabourValues?: (row: T) => string
  defaultPageSize?: number
  pageSizeOptions?: readonly number[]
  onPageSizeChange?: (pageSize: number) => void
  onFilteredDataChange?: (rows: readonly T[]) => void
  onSelectedRowsChange?: (rows: readonly T[]) => void
  getExportSummaryRows?: (rows: readonly T[]) => unknown[][]
  emptyState?: React.ReactNode
  getViewDetails?: (row: T) => {
    title: string
    fields: DataTableDetailField[]
  }
  onView?: (row: T) => boolean | void
  getThermalData?: (row: T) => ThermalPrintData
  onEdit?: (row: T) => void
  onDelete?: (row: T) => void
  onBulkDelete?: (rows: T[]) => Promise<void> | void
  exportFileName?: string
  onPrint?: (row: T) => void
  extraActions?: (row: T) => readonly DataTableExtraAction[]
  /** Kept optional for backwards compatibility; search bar is disabled globally. */
  searchPlaceholder?: string
}

const DEFAULT_PAGE_SIZES = [10, 25, 50, 100] as const

export function DataTable<T>({
  data,
  columns,
  getRowId,
  getDateValue,
  filterOptions,
  getFilterCategory,
  labourOptions,
  getLabourValues,
  defaultPageSize = 10,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  onPageSizeChange,
  onFilteredDataChange,
  onSelectedRowsChange,
  getExportSummaryRows,
  emptyState,
  getViewDetails,
  onView,
  getThermalData,
  onEdit,
  onDelete,
  onBulkDelete,
  exportFileName = "atl-desk-export",
  onPrint,
  extraActions,
}: DataTableProps<T>) {
  const [dateFrom, setDateFrom] = React.useState("")
  const [dateTo, setDateTo] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState("all")
  const [labourFilter, setLabourFilter] = React.useState("all")
  const [sortCol, setSortCol] = React.useState<string | null>(null)
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc")
  const [pageSize, setPageSize] = React.useState(defaultPageSize)
  const [page, setPage] = React.useState(1)
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set()
  )
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false)
  const [isBulkDeleting, setIsBulkDeleting] = React.useState(false)
  const [thermalPayload, setThermalPayload] = React.useState<string | null>(
    null
  )
  const [thermalCopied, setThermalCopied] = React.useState(false)
  const [viewingRow, setViewingRow] = React.useState<T | null>(null)

  const getFilterCategoryRef = React.useRef(getFilterCategory)
  getFilterCategoryRef.current = getFilterCategory
  const getLabourValuesRef = React.useRef(getLabourValues)
  getLabourValuesRef.current = getLabourValues
  const getDateValueRef = React.useRef(getDateValue)
  getDateValueRef.current = getDateValue
  const getRowIdRef = React.useRef(getRowId)
  getRowIdRef.current = getRowId

  const filteredData = React.useMemo(() => {
    return data.filter((row) => {
      if (
        categoryFilter !== "all" &&
        getFilterCategoryRef.current &&
        getFilterCategoryRef.current(row) !== categoryFilter
      ) {
        return false
      }
      if (labourFilter !== "all" && getLabourValuesRef.current) {
        const names = getLabourValuesRef
          .current(row)
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
        if (!names.includes(labourFilter.toLowerCase())) {
          return false
        }
      }
      if ((dateFrom || dateTo) && getDateValueRef.current) {
        const rowDate = getDateValueRef.current(row).slice(0, 10)
        if (dateFrom && rowDate < dateFrom) return false
        if (dateTo && rowDate > dateTo) return false
      }
      return true
    })
  }, [data, categoryFilter, labourFilter, dateFrom, dateTo])

  const onFilteredDataChangeRef = React.useRef(onFilteredDataChange)
  onFilteredDataChangeRef.current = onFilteredDataChange
  const lastFilteredSignatureRef = React.useRef<string | null>(null)

  React.useEffect(() => {
    if (!onFilteredDataChangeRef.current) return
    const signature = filteredData.map((r) => getRowIdRef.current(r)).join("|")
    if (lastFilteredSignatureRef.current === signature) return
    lastFilteredSignatureRef.current = signature
    onFilteredDataChangeRef.current(filteredData)
  }, [filteredData])

  const sortedData = React.useMemo(() => {
    if (!sortCol) return filteredData
    const col = columns.find((c) => c.id === sortCol)
    if (!col?.sortValue) return filteredData

    const getVal = col.sortValue
    return [...filteredData].sort((a, b) => {
      const av = getVal(a)
      const bv = getVal(b)
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv), undefined, { numeric: true })
      return sortDir === "asc" ? cmp : -cmp
    })
  }, [filteredData, sortCol, sortDir, columns])

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const paginatedRows = sortedData.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  )

  const pageRowIds = paginatedRows.map(getRowId)
  const allPageSelected =
    pageRowIds.length > 0 && pageRowIds.every((id) => selectedIds.has(id))

  function toggleSelectAllPage(checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const id of pageRowIds) {
        if (checked) {
          next.add(id)
        } else {
          next.delete(id)
        }
      }
      return next
    })
  }

  function toggleSelectRow(id: string, checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) {
        next.add(id)
      } else {
        next.delete(id)
      }
      return next
    })
  }

  const hasActions = Boolean(
    getViewDetails || onEdit || onDelete || onPrint || extraActions
  )

  const pageSizeItems = React.useMemo(
    () =>
      pageSizeOptions.map((n) => ({
        value: String(n),
        label: `${n} rows`,
      })),
    [pageSizeOptions]
  )

  const filterSelectItems = React.useMemo(
    () =>
      filterOptions
        ? [{ value: "all", label: "All" }, ...filterOptions]
        : [],
    [filterOptions]
  )

  const labourSelectItems = React.useMemo(
    () =>
      labourOptions && labourOptions.length > 0
        ? [{ value: "all", label: "All Labours" }, ...labourOptions]
        : [],
    [labourOptions]
  )

  function toggleSort(columnId: string) {
    if (sortCol !== columnId) {
      setSortCol(columnId)
      setSortDir("asc")
    } else if (sortDir === "asc") {
      setSortDir("desc")
    } else {
      setSortCol(null)
    }
    setPage(1)
  }

  const activeFilterCount =
    (categoryFilter !== "all" ? 1 : 0) +
    (labourFilter !== "all" ? 1 : 0) +
    (dateFrom || dateTo ? 1 : 0)

  const selectedRows = React.useMemo(
    () => data.filter((row) => selectedIds.has(getRowIdRef.current(row))),
    [data, selectedIds]
  )

  const onSelectedRowsChangeRef = React.useRef(onSelectedRowsChange)
  onSelectedRowsChangeRef.current = onSelectedRowsChange
  const lastSelectedSignatureRef = React.useRef<string | null>(null)

  React.useEffect(() => {
    if (!onSelectedRowsChangeRef.current) return
    const signature = selectedRows.map((r) => getRowIdRef.current(r)).join("|")
    if (lastSelectedSignatureRef.current === signature) return
    lastSelectedSignatureRef.current = signature
    onSelectedRowsChangeRef.current(selectedRows)
  }, [selectedRows])

  function buildExportTable(rowsToExport: readonly T[]) {
    if (getViewDetails) {
      const first = getViewDetails(rowsToExport[0])
      const headers = first.fields.map((f) => f.label)
      const body = rowsToExport.map((row) =>
        getViewDetails(row).fields.map((f) => f.value)
      )
      return { headers, body }
    }
    const exportCols = columns.filter((c) => Boolean(c.filterValue || c.sortValue))
    const cols = exportCols.length > 0 ? exportCols : columns
    const headers = cols.map((c) => c.header)
    const body = rowsToExport.map((row) =>
      cols.map((c) =>
        c.filterValue
          ? c.filterValue(row)
          : c.sortValue
            ? String(c.sortValue(row))
            : ""
      )
    )
    return { headers, body }
  }

  function handleBulkExport(format: "csv" | "xlsx") {
    if (selectedRows.length === 0) return
    const { headers, body } = buildExportTable(selectedRows)
    const summary = buildExportSummary(headers, body)
    const summaryAoa = getExportSummaryRows
      ? getExportSummaryRows(selectedRows)
      : buildSummaryAoa(summary)
    const stamp = new Date().toISOString().slice(0, 10)

    const blob =
      format === "csv"
        ? new Blob([generateCsv(headers, [...body, [], ...summaryAoa])], {
          type: "text/csv;charset=utf-8",
        })
        : (() => {
          const summableIndices = new Set(
            summary.summableColumns.map((c) => c.index)
          )
          const numericBody = body.map((row) =>
            row.map((cell, idx) => {
              if (!summableIndices.has(idx)) return cell
              const parsed = parseNumericCell(cell)
              return parsed !== null ? parsed : cell
            })
          )
          const ws = XLSX.utils.aoa_to_sheet([headers, ...numericBody])
          const firstDataRow = 2
          const lastDataRow = numericBody.length + 1
          const totalsRow = headers.map((_, idx) => {
            if (idx === 0) return `TOTAL (${numericBody.length})`
            if (!summableIndices.has(idx)) return ""
            const colLetter = XLSX.utils.encode_col(idx)
            return numericBody.length > 0
              ? { f: `SUM(${colLetter}${firstDataRow}:${colLetter}${lastDataRow})`, t: "n" }
              : 0
          })
          XLSX.utils.sheet_add_aoa(ws, [totalsRow], {
            origin: `A${lastDataRow + 1}`,
          })
          const summarySheet = XLSX.utils.aoa_to_sheet(summaryAoa)
          const wb = XLSX.utils.book_new()
          XLSX.utils.book_append_sheet(wb, ws, "Selected")
          XLSX.utils.book_append_sheet(wb, summarySheet, "Summary")
          const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" })
          return new Blob([new Uint8Array(buf)], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          })
        })()

    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `${exportFileName}-${stamp}.${format}`
    link.click()
    URL.revokeObjectURL(url)
  }

  function buildThermalRecords(rowsToPrint: readonly T[]): ThermalRecord[] {
    return rowsToPrint.map((row) => {
      if (getViewDetails) {
        const d = getViewDetails(row)
        return {
          title: d.title,
          fields: d.fields,
        }
      }
      return {
        title: `Record ${getRowId(row).slice(0, 8)}`,
        fields: columns.map((c) => ({
          label: c.header,
          value: c.filterValue
            ? c.filterValue(row)
            : c.sortValue
              ? String(c.sortValue(row))
              : "",
        })),
      }
    })
  }

  function buildThermalPayloadItems(rowsToPrint: readonly T[]): ThermalPrintData[] {
    return rowsToPrint.map((row) => {
      if (getThermalData) {
        return getThermalData(row)
      }
      const fallbackDate = getDateValue
        ? getDateValue(row).slice(0, 10)
        : new Date().toISOString().slice(0, 10)
      const details: Record<string, string | number> = {}
      if (getViewDetails) {
        for (const f of getViewDetails(row).fields) {
          details[f.label] = f.value
        }
      }
      return {
        tokenId: getRowId(row).slice(0, 8).toUpperCase(),
        tokenType: "Manufacturing",
        date: fallbackDate,
        details,
        amount: 0,
      }
    })
  }

  function handlePrintSelected() {
    if (selectedRows.length === 0) return
    const records = buildThermalRecords(selectedRows)
    printRecordsSlip(`${selectedRows.length} Selected Record(s)`, records)
  }

  function handleThermalBluetooth(rowsToPrint: readonly T[]) {
    if (rowsToPrint.length === 0) return
    const payload = generateThermalPrintBatch(
      buildThermalPayloadItems(rowsToPrint)
    )
    setThermalCopied(false)
    if (isAndroid() && shareToBluetoothPrint(payload)) {
      return
    }
    setThermalPayload(payload)
  }

  async function handleShareToBluetoothPrint() {
    if (!thermalPayload) return
    if (shareToBluetoothPrint(thermalPayload)) {
      return
    }
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          text: thermalPayload,
        })
        return
      } catch {
        // Fallback to copy
      }
    }
    await copyThermalPayload()
  }

  async function copyThermalPayload() {
    if (!thermalPayload || typeof navigator === "undefined") return
    await navigator.clipboard.writeText(thermalPayload)
    setThermalCopied(true)
    setTimeout(() => setThermalCopied(false), 2000)
  }

  async function handleConfirmBulkDelete() {
    if (!onBulkDelete || selectedRows.length === 0) return
    setIsBulkDeleting(true)
    try {
      await onBulkDelete(selectedRows)
      setSelectedIds(new Set())
      setIsBulkDeleteOpen(false)
    } finally {
      setIsBulkDeleting(false)
    }
  }

  const viewingDetails =
    viewingRow && getViewDetails ? getViewDetails(viewingRow) : null

  return (
    <div className="flex flex-col gap-3">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Popover>
            <PopoverTrigger
              render={
                <Button type="button" variant="outline" size="sm" />
              }
            >
              <FilterIcon data-icon="inline-start" />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {activeFilterCount}
                </Badge>
              )}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72">
              <PopoverHeader>
                <PopoverTitle className="flex items-center justify-between">
                  <span>Filter Records</span>
                  {activeFilterCount > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        setCategoryFilter("all")
                        setLabourFilter("all")
                        setDateFrom("")
                        setDateTo("")
                        setPage(1)
                      }}
                    >
                      <XIcon data-icon="inline-start" />
                      Reset
                    </Button>
                  )}
                </PopoverTitle>
              </PopoverHeader>

              <FieldGroup>
                {filterSelectItems.length > 0 && (
                  <Field>
                    <FieldLabel>Category / Status</FieldLabel>
                    <Select
                      items={filterSelectItems}
                      value={categoryFilter}
                      onValueChange={(v) => {
                        setCategoryFilter(v ?? "all")
                        setPage(1)
                      }}
                    >
                      <SelectTrigger aria-label="Filter rows" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {filterSelectItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                )}

                {labourSelectItems.length > 0 && getLabourValues && (
                  <Field>
                    <FieldLabel>Labour</FieldLabel>
                    <Select
                      items={labourSelectItems}
                      value={labourFilter}
                      onValueChange={(v) => {
                        setLabourFilter(v ?? "all")
                        setPage(1)
                      }}
                    >
                      <SelectTrigger
                        aria-label="Filter by labour"
                        className="w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {labourSelectItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                )}

                <Field>
                  <FieldLabel className="flex items-center gap-1.5">
                    <CalendarIcon className="size-3.5" />
                    <span>From Date</span>
                  </FieldLabel>
                  <Input
                    type="date"
                    aria-label="Filter from date"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value)
                      setPage(1)
                    }}
                  />
                </Field>

                <Field>
                  <FieldLabel className="flex items-center gap-1.5">
                    <CalendarIcon className="size-3.5" />
                    <span>To Date</span>
                  </FieldLabel>
                  <Input
                    type="date"
                    aria-label="Filter to date"
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value)
                      setPage(1)
                    }}
                  />
                </Field>
              </FieldGroup>
            </PopoverContent>
          </Popover>

          {activeFilterCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setCategoryFilter("all")
                setLabourFilter("all")
                setDateFrom("")
                setDateTo("")
                setPage(1)
              }}
            >
              <XIcon data-icon="inline-start" />
              Clear filters
            </Button>
          )}
        </div>

        {selectedIds.size > 0 && (
          <div className="flex items-center gap-1.5">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button type="button" variant="outline" size="sm" />
                }
              >
                <span>Actions ({selectedIds.size})</span>
                <ChevronDownIcon data-icon="inline-end" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={handlePrintSelected}>
                    <PrinterIcon />
                    <span>Print Selected</span>
                  </DropdownMenuItem>
                  {getThermalData && (
                    <DropdownMenuItem
                      onClick={() => handleThermalBluetooth(selectedRows)}
                    >
                      <Share2Icon />
                      <span>Thermal Print</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => handleBulkExport("csv")}>
                    <DownloadIcon />
                    <span>Export CSV</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleBulkExport("xlsx")}>
                    <FileSpreadsheetIcon />
                    <span>Export XLSX</span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                {onBulkDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setIsBulkDeleteOpen(true)}
                      >
                        <Trash2Icon />
                        <span>Delete Selected</span>
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Clear selection"
              onClick={() => setSelectedIds(new Set())}
            >
              <XIcon />
            </Button>
          </div>
        )}
      </div>

      {/* Table */}
      {sortedData.length === 0 ? (
        emptyState ?? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            No matching records found.
          </p>
        )
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  aria-label="Select all rows on page"
                  checked={allPageSelected}
                  onCheckedChange={(checked) =>
                    toggleSelectAllPage(Boolean(checked))
                  }
                />
              </TableHead>
              {columns.map((col) => (
                <TableHead key={col.id} className={col.headerClassName}>
                  {col.sortValue ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-medium hover:text-foreground"
                      onClick={() => toggleSort(col.id)}
                    >
                      <span>{col.header}</span>
                      {sortCol === col.id ? (
                        sortDir === "asc" ? (
                          <ArrowUpIcon className="size-3" />
                        ) : (
                          <ArrowDownIcon className="size-3" />
                        )
                      ) : (
                        <ArrowUpDownIcon className="size-3 opacity-50" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </TableHead>
              ))}
              {hasActions && (
                <TableHead className="w-12 text-right">Actions</TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedRows.map((row) => {
              const rowId = getRowId(row)
              const rowExtras = extraActions ? extraActions(row) : []
              const details = getViewDetails ? getViewDetails(row) : null

              return (
                <TableRow
                  key={rowId}
                  data-state={selectedIds.has(rowId) ? "selected" : undefined}
                >
                  <TableCell>
                    <Checkbox
                      aria-label={`Select row ${rowId}`}
                      checked={selectedIds.has(rowId)}
                      onCheckedChange={(checked) =>
                        toggleSelectRow(rowId, Boolean(checked))
                      }
                    />
                  </TableCell>
                  {columns.map((col) => (
                    <TableCell key={col.id} className={col.className}>
                      {col.cell(row)}
                    </TableCell>
                  ))}
                  {hasActions && (
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Row actions"
                            />
                          }
                        >
                          <MoreHorizontalIcon />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuGroup>
                            {getViewDetails && (
                              <DropdownMenuItem
                                onClick={() => {
                                  if (onView?.(row)) return
                                  setViewingRow(row)
                                }}
                              >
                                <EyeIcon />
                                <span>View</span>
                              </DropdownMenuItem>
                            )}
                            {(onPrint || details) && (
                              <>
                                <DropdownMenuItem
                                  onClick={() => {
                                    if (onPrint) {
                                      onPrint(row)
                                    } else if (details) {
                                      printRecordsSlip(details.title, [
                                        {
                                          title: details.title,
                                          fields: details.fields,
                                        },
                                      ])
                                    }
                                  }}
                                >
                                  <PrinterIcon />
                                  <span>Print</span>
                                </DropdownMenuItem>
                                {getThermalData && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      handleThermalBluetooth([row])
                                    }
                                  >
                                    <Share2Icon />
                                    <span>Thermal Print</span>
                                  </DropdownMenuItem>
                                )}
                              </>
                            )}
                            {onEdit && (
                              <DropdownMenuItem onClick={() => onEdit(row)}>
                                <PencilIcon />
                                <span>Edit</span>
                              </DropdownMenuItem>
                            )}
                            {rowExtras.map((extra) => (
                              <DropdownMenuItem
                                key={extra.label}
                                onClick={extra.onClick}
                              >
                                {extra.icon}
                                <span>{extra.label}</span>
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuGroup>
                          {onDelete && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuGroup>
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => onDelete(row)}
                                >
                                  <Trash2Icon />
                                  <span>Delete</span>
                                </DropdownMenuItem>
                              </DropdownMenuGroup>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}

      {/* Dynamic Pagination Footer */}
      <div className="flex flex-col gap-2 pt-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-2 sm:justify-start">
          <span>
            Showing{" "}
            {sortedData.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
            {Math.min(safePage * pageSize, sortedData.length)} of{" "}
            {sortedData.length}
          </span>
          <div className="w-28">
            <Select
              items={pageSizeItems}
              value={String(pageSize)}
              onValueChange={(v) => {
                if (!v) return
                const next = Number(v)
                setPageSize(next)
                setPage(1)
                onPageSizeChange?.(next)
              }}
            >
              <SelectTrigger
                size="sm"
                aria-label="Rows per page"
                className={cn("w-full")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {pageSizeItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <span>
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Previous page"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeftIcon />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Next page"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRightIcon />
            </Button>
          </div>
        </div>
      </div>

      {/* Built-in View Details Dialog */}
      <Dialog
        open={Boolean(viewingDetails)}
        onOpenChange={(open) => {
          if (!open) setViewingRow(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{viewingDetails?.title ?? "Details"}</DialogTitle>
            <DialogDescription>Record details</DialogDescription>
          </DialogHeader>
          {viewingDetails && (
            <div className="divide-y rounded-md border">
              {viewingDetails.fields.map((field) => (
                <div
                  key={field.label}
                  className="flex items-center justify-between gap-4 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-muted-foreground">
                    {field.label}
                  </span>
                  <span className="text-right break-all">{field.value}</span>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            {viewingDetails && (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  printRecordsSlip(viewingDetails.title, [
                    {
                      title: viewingDetails.title,
                      fields: viewingDetails.fields,
                    },
                  ])
                }
              >
                <PrinterIcon data-icon="inline-start" />
                Print
              </Button>
            )}
            <Button type="button" onClick={() => setViewingRow(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Thermal Bluetooth Print Dialog */}
      <Dialog
        open={Boolean(thermalPayload)}
        onOpenChange={(open) => {
          if (!open) setThermalPayload(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thermal Printer (Bluetooth Print)</DialogTitle>
            <DialogDescription>
              Formatted for Mate Technologies Bluetooth Print (`&lt;BAF&gt;` &amp;
              `&lt;QR&gt;`). Share directly to `mate.bluetoothprint` on Android
              or copy the payload.
            </DialogDescription>
          </DialogHeader>
          {thermalPayload && (
            <pre className="max-h-64 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[11px] whitespace-pre-wrap">
              {thermalPayload}
            </pre>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => void copyThermalPayload()}
            >
              {thermalCopied ? (
                <CheckIcon data-icon="inline-start" />
              ) : (
                <CopyIcon data-icon="inline-start" />
              )}
              {thermalCopied ? "Copied" : "Copy"}
            </Button>
            <Button
              type="button"
              onClick={() => void handleShareToBluetoothPrint()}
            >
              <Share2Icon data-icon="inline-start" />
              Send to Bluetooth Print
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={isBulkDeleteOpen}
        onOpenChange={setIsBulkDeleteOpen}
        title={`Delete ${selectedRows.length} selected record(s)?`}
        description="All selected records will be permanently removed. This action cannot be undone."
        isDeleting={isBulkDeleting}
        onConfirm={handleConfirmBulkDelete}
      />
    </div>
  )
}
