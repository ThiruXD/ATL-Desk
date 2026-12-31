"use client"

import * as React from "react"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PrinterIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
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
import { Input } from "@/components/ui/input"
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
  searchPlaceholder?: string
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
  onPrint?: (row: T) => void
  extraActions?: (row: T) => readonly DataTableExtraAction[]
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
  searchPlaceholder = "Search...",
  filterOptions,
  getFilterCategory,
  defaultPageSize = 10,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  emptyState,
  getViewDetails,
  onEdit,
  onDelete,
  onPrint,
  extraActions,
}: DataTableProps<T>) {
  const [search, setSearch] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState("all")
  const [sortCol, setSortCol] = React.useState<string | null>(null)
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc")
  const [pageSize, setPageSize] = React.useState(defaultPageSize)
  const [page, setPage] = React.useState(1)
  const [viewingRow, setViewingRow] = React.useState<T | null>(null)

  const filteredData = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return data.filter((row) => {
      if (
        categoryFilter !== "all" &&
        getFilterCategory &&
        getFilterCategory(row) !== categoryFilter
      ) {
        return false
      }
      if (!q) return true
      return columns.some((col) => {
        if (!col.filterValue) return false
        return col.filterValue(row).toLowerCase().includes(q)
      })
    })
  }, [data, search, categoryFilter, getFilterCategory, columns])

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

  const viewingDetails =
    viewingRow && getViewDetails ? getViewDetails(viewingRow) : null

  return (
    <div className="flex flex-col gap-3">
      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder={searchPlaceholder}
            className="pl-8"
          />
        </div>

        {filterSelectItems.length > 0 && (
          <div className="w-full sm:w-48">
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
              const rowExtras = extraActions ? extraActions(row) : []
              const details = getViewDetails ? getViewDetails(row) : null

              return (
                <TableRow key={getRowId(row)}>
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
    </div>
  )
}
