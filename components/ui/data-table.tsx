"use client"

import * as React from "react"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  EyeIcon,
  FileSpreadsheetIcon,
  FilterIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PrinterIcon,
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
  defaultPageSize?: number
  pageSizeOptions?: readonly number[]
  emptyState?: React.ReactNode
  getViewDetails?: (row: T) => {
    title: string
    fields: DataTableDetailField[]
  }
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

function printRecordDetails(title: string, fields: DataTableDetailField[]) {
  const win = window.open("", "_blank", "width=640,height=720")
  if (!win) return

  const rowsHtml = fields
    .map(
      (f) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#52525b;font-weight:500;">${f.label}</td><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">${f.value}</td></tr>`
    )
    .join("")

  win.document.write(`<!doctype html>
<html>
  <head>
    <title>${title}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #09090b; }
      h1 { font-size: 18px; margin: 0 0 16px; }
      table { width: 100%; border-collapse: collapse; font-size: 13px; }
    </style>
  </head>
  <body>
    <h1>ATL Desk — ${title}</h1>
    <table><tbody>${rowsHtml}</tbody></table>
  </body>
</html>`)
  win.document.close()
  win.focus()
  win.print()
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  getDateValue,
  filterOptions,
  getFilterCategory,
  defaultPageSize = 10,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  emptyState,
  getViewDetails,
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
  const [sortCol, setSortCol] = React.useState<string | null>(null)
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc")
  const [pageSize, setPageSize] = React.useState(defaultPageSize)
  const [page, setPage] = React.useState(1)
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set()
  )
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false)
  const [isBulkDeleting, setIsBulkDeleting] = React.useState(false)
  const [viewingRow, setViewingRow] = React.useState<T | null>(null)

  const filteredData = React.useMemo(() => {
    return data.filter((row) => {
      if (
        categoryFilter !== "all" &&
        getFilterCategory &&
        getFilterCategory(row) !== categoryFilter
      ) {
        return false
      }
      if ((dateFrom || dateTo) && getDateValue) {
        const rowDate = getDateValue(row).slice(0, 10)
        if (dateFrom && rowDate < dateFrom) return false
        if (dateTo && rowDate > dateTo) return false
      }
      return true
    })
  }, [data, categoryFilter, getFilterCategory, dateFrom, dateTo, getDateValue])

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
    (categoryFilter !== "all" ? 1 : 0) + (dateFrom || dateTo ? 1 : 0)

  const selectedRows = React.useMemo(
    () => data.filter((row) => selectedIds.has(getRowId(row))),
    [data, selectedIds, getRowId]
  )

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
    const stamp = new Date().toISOString().slice(0, 10)

    const blob =
      format === "csv"
        ? new Blob([generateCsv(headers, body)], {
            type: "text/csv;charset=utf-8",
          })
        : (() => {
            const ws = XLSX.utils.aoa_to_sheet([headers, ...body])
            const wb = XLSX.utils.book_new()
            XLSX.utils.book_append_sheet(wb, ws, "Selected")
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
                                onClick={() => setViewingRow(row)}
                              >
                                <EyeIcon />
                                <span>View</span>
                              </DropdownMenuItem>
                            )}
                            {(onPrint || details) && (
                              <DropdownMenuItem
                                onClick={() => {
                                  if (onPrint) {
                                    onPrint(row)
                                  } else if (details) {
                                    printRecordDetails(
                                      details.title,
                                      details.fields
                                    )
                                  }
                                }}
                              >
                                <PrinterIcon />
                                <span>Print</span>
                              </DropdownMenuItem>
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
                setPageSize(Number(v))
                setPage(1)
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
                  printRecordDetails(
                    viewingDetails.title,
                    viewingDetails.fields
                  )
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
