"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  CalendarClockIcon,
  DownloadIcon,
  FactoryIcon,
  PlusIcon,
  Trash2Icon,
  TruckIcon,
  XIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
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
  CardSkeleton,
  TableSkeleton,
} from "@/components/ui/skeleton-presets"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { generateCsv } from "@/lib/exports/csv"
import { generateProjectWorkbook } from "@/lib/exports/xlsx"
import type {
  BrickCostRecord,
  LabourDayWageRecord,
} from "@/lib/settings/brick-costs"

type ManufacturingKind = "token" | "delivery" | "labour_work"

interface TokenRow {
  id: string
  workDate: string
  shift: string
  brickType: string
  quantity: number
  ratePerBrick: number
  totalAmount: number
  cementBagsUsed: number
  labours: string | null
  notes: string | null
}

const SHIFT_ITEMS = [
  { value: "Day", label: "Day" },
  { value: "Night", label: "Night" },
]

interface DeliveryRow {
  id: string
  deliveryDate: string
  destination: string
  brickType: string
  quantity: number
  ratePerBrick: number
  totalAmount: number
  notes: string | null
}

interface LabourWorkRow {
  id: string
  workDate: string
  workerName: string
  labourRole: string
  daysWorked: number
  ratePerDay: number
  totalAmount: number
  notes: string | null
}

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

function formatMoney(value: number) {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function ManufacturingManager() {
  const [activeTab, setActiveTab] = React.useState<ManufacturingKind>("token")
  const [tokens, setTokens] = React.useState<TokenRow[]>([])
  const [deliveries, setDeliveries] = React.useState<DeliveryRow[]>([])
  const [labourWorks, setLabourWorks] = React.useState<LabourWorkRow[]>([])
  const [mfgRates, setMfgRates] = React.useState<BrickCostRecord[]>([])
  const [deliveryRates, setDeliveryRates] = React.useState<BrickCostRecord[]>(
    []
  )
  const [wageRates, setWageRates] = React.useState<LabourDayWageRecord[]>([])
  const [labourProfiles, setLabourProfiles] = React.useState<
    Array<{ value: string; label: string }>
  >([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // Add Dialog state
  const [isAddOpen, setIsAddOpen] = React.useState(false)
  const [dateInput, setDateInput] = React.useState(todayIso)
  const [shiftInput, setShiftInput] = React.useState("Day")
  const [destinationInput, setDestinationInput] = React.useState("")
  const [workerNameInput, setWorkerNameInput] = React.useState("")
  const [typeInput, setTypeInput] = React.useState("")
  const [qtyOrDaysInput, setQtyOrDaysInput] = React.useState("")
  const [rateInput, setRateInput] = React.useState("")
  const [cementBagsInput, setCementBagsInput] = React.useState("0")
  const [labourNameInput, setLabourNameInput] = React.useState("")
  const [tokenLabours, setTokenLabours] = React.useState<string[]>([])
  const [notesInput, setNotesInput] = React.useState("")
  const [formError, setFormError] = React.useState<string | null>(null)

  // Delete confirmation state
  const [deletingItem, setDeletingItem] = React.useState<{
    kind: ManufacturingKind
    id: string
    label: string
  } | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [mfgRes, settingsRes, profilesRes] = await Promise.all([
          fetch("/api/manufacturing"),
          fetch("/api/settings/brick-costs"),
          fetch("/api/profiles?role=labour"),
        ])
        const mfgData = (await mfgRes.json()) as {
          tokens?: TokenRow[]
          deliveries?: DeliveryRow[]
          labourWorks?: LabourWorkRow[]
          error?: string
        }
        const settingsData = (await settingsRes.json()) as {
          manufacturing?: BrickCostRecord[]
          delivery?: BrickCostRecord[]
          dayWages?: LabourDayWageRecord[]
        }
        const profilesData = (await profilesRes.json()) as {
          profiles?: Array<{ id: string; name: string }>
        }

        if (cancelled) return
        if (!mfgRes.ok) {
          setError(mfgData.error ?? "Failed to load manufacturing data.")
          return
        }

        setTokens(mfgData.tokens ?? [])
        setDeliveries(mfgData.deliveries ?? [])
        setLabourWorks(mfgData.labourWorks ?? [])
        setMfgRates(settingsData.manufacturing ?? [])
        setDeliveryRates(settingsData.delivery ?? [])
        setWageRates(settingsData.dayWages ?? [])
        setLabourProfiles(
          (profilesData.profiles ?? []).map((p) => ({
            value: p.name,
            label: p.name,
          }))
        )
      } catch {
        if (!cancelled) {
          setError("Network error while loading manufacturing data.")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const activeSelectItems = React.useMemo(() => {
    if (activeTab === "token") {
      return mfgRates.map((r) => ({ value: r.brickType, label: r.brickType }))
    }
    if (activeTab === "delivery") {
      return deliveryRates.map((r) => ({
        value: r.brickType,
        label: r.brickType,
      }))
    }
    return wageRates.map((r) => ({
      value: r.labourRole,
      label: r.labourRole,
    }))
  }, [activeTab, mfgRates, deliveryRates, wageRates])

  function handleTypeSelect(val: string | null) {
    if (!val) return
    setTypeInput(val)
    if (activeTab === "token") {
      const found = mfgRates.find((r) => r.brickType === val)
      if (found) setRateInput(String(found.costPerBrick))
    } else if (activeTab === "delivery") {
      const found = deliveryRates.find((r) => r.brickType === val)
      if (found) setRateInput(String(found.costPerBrick))
    } else {
      const found = wageRates.find((r) => r.labourRole === val)
      if (found) setRateInput(String(found.costPerDay))
    }
  }

  function openAddDialog() {
    setFormError(null)
    setDateInput(todayIso())
    setShiftInput("Day")
    setDestinationInput("")
    setWorkerNameInput("")
    setTypeInput("")
    setQtyOrDaysInput(activeTab === "labour_work" ? "1" : "")
    setRateInput("")
    setCementBagsInput("0")
    setLabourNameInput("")
    setTokenLabours([])
    setNotesInput("")
    setIsAddOpen(true)
  }

  function addLabourToList(nameToAdd: string) {
    const trimmed = nameToAdd.trim()
    if (!trimmed) return
    setTokenLabours((prev) =>
      prev.includes(trimmed) ? prev : [...prev, trimmed]
    )
    setLabourNameInput("")
  }

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const qty = Number(qtyOrDaysInput)
    const rate = Number(rateInput)
    if (!dateInput || !typeInput.trim() || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(rate) || rate < 0) {
      setFormError("Please fill all required fields with valid numbers.")
      return
    }

    const payload =
      activeTab === "token"
        ? {
            kind: "token",
            workDate: dateInput,
            shift: shiftInput,
            brickType: typeInput.trim(),
            quantity: qty,
            ratePerBrick: rate,
            cementBagsUsed: Number(cementBagsInput || 0),
            labours: tokenLabours,
            notes: notesInput.trim() || null,
          }
        : activeTab === "delivery"
          ? {
              kind: "delivery",
              deliveryDate: dateInput,
              destination: destinationInput.trim(),
              brickType: typeInput.trim(),
              quantity: qty,
              ratePerBrick: rate,
              notes: notesInput.trim() || null,
            }
          : {
              kind: "labour_work",
              workDate: dateInput,
              workerName: workerNameInput.trim(),
              labourRole: typeInput.trim(),
              daysWorked: qty,
              ratePerDay: rate,
              notes: notesInput.trim() || null,
            }

    if (activeTab === "delivery" && !destinationInput.trim()) {
      setFormError("Destination is required.")
      return
    }
    if (activeTab === "labour_work" && !workerNameInput.trim()) {
      setFormError("Worker name is required.")
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch("/api/manufacturing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = (await res.json()) as {
        item?: TokenRow | DeliveryRow | LabourWorkRow
        error?: string
      }
      if (!res.ok || !data.item) {
        setFormError(data.error ?? "Failed to save record.")
        return
      }

      if (activeTab === "token") {
        setTokens((prev) => [data.item as TokenRow, ...prev])
      } else if (activeTab === "delivery") {
        setDeliveries((prev) => [data.item as DeliveryRow, ...prev])
      } else {
        setLabourWorks((prev) => [data.item as LabourWorkRow, ...prev])
      }
      setIsAddOpen(false)
    } catch {
      setFormError("Network error while saving record.")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function confirmDelete() {
    if (!deletingItem) return
    setIsDeleting(true)
    try {
      const res = await fetch(
        `/api/manufacturing?id=${encodeURIComponent(deletingItem.id)}&kind=${deletingItem.kind}`,
        { method: "DELETE" }
      )
      if (!res.ok) {
        setError("Failed to delete record.")
        return
      }
      if (deletingItem.kind === "token") {
        setTokens((prev) => prev.filter((r) => r.id !== deletingItem.id))
      } else if (deletingItem.kind === "delivery") {
        setDeliveries((prev) => prev.filter((r) => r.id !== deletingItem.id))
      } else {
        setLabourWorks((prev) => prev.filter((r) => r.id !== deletingItem.id))
      }
      setDeletingItem(null)
    } finally {
      setIsDeleting(false)
    }
  }

  function handleExport(format: "csv" | "xlsx") {
    const items =
      activeTab === "token"
        ? tokens.map((t) => ({
            date: t.workDate,
            category: t.shift,
            description: t.brickType,
            quantity: t.quantity,
            unitCost: t.ratePerBrick,
            totalAmount: t.totalAmount,
          }))
        : activeTab === "delivery"
          ? deliveries.map((d) => ({
              date: d.deliveryDate,
              category: d.destination,
              description: d.brickType,
              quantity: d.quantity,
              unitCost: d.ratePerBrick,
              totalAmount: d.totalAmount,
            }))
          : labourWorks.map((w) => ({
              date: w.workDate,
              category: w.labourRole,
              description: w.workerName,
              quantity: w.daysWorked,
              unitCost: w.ratePerDay,
              totalAmount: w.totalAmount,
            }))

    const blob =
      format === "csv"
        ? new Blob(
            [
              generateCsv(
                ["Date", "Category", "Description", "Qty/Days", "Rate", "Total"],
                items.map((i) => [
                  i.date,
                  i.category,
                  i.description,
                  i.quantity,
                  i.unitCost,
                  i.totalAmount,
                ])
              ),
            ],
            { type: "text/csv;charset=utf-8" }
          )
        : new Blob(
            [
              new Uint8Array(
                generateProjectWorkbook({
                  sheetName: `Mfg-${activeTab}`,
                  items,
                })
              ),
            ],
            {
              type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            }
          )

    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `atl-manufacturing-${activeTab}-${todayIso()}.${format}`
    link.click()
    URL.revokeObjectURL(url)
  }

  const totalBricksMade = tokens.reduce((s, t) => s + t.quantity, 0)
  const totalBricksDelivered = deliveries.reduce((s, d) => s + d.quantity, 0)
  const totalWagePayout = labourWorks.reduce((s, w) => s + w.totalAmount, 0)

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Manufacturing Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <CardSkeleton lines={1} />
          <CardSkeleton lines={1} />
          <CardSkeleton lines={1} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Bricks Manufactured</span>
                <FactoryIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{totalBricksMade.toLocaleString()} pcs</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Across {tokens.length} daily manufacturing tokens
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Bricks Delivered</span>
                <TruckIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{totalBricksDelivered.toLocaleString()} pcs</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Across {deliveries.length} dispatch entries
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Day-Wage Labour</span>
                <CalendarClockIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{formatMoney(totalWagePayout)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Across {labourWorks.length} daily work entries
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs
        value={activeTab}
        className="flex flex-col gap-4"
        onValueChange={(v) => setActiveTab(v as ManufacturingKind)}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="grid h-auto w-full grid-cols-3 sm:inline-flex sm:h-8 sm:w-fit">
            <TabsTrigger value="token" className="min-w-0 px-2 py-1.5 sm:px-3">
              <FactoryIcon className="hidden sm:block" />
              <span className="truncate">Tokens</span>
            </TabsTrigger>
            <TabsTrigger value="delivery" className="min-w-0 px-2 py-1.5 sm:px-3">
              <TruckIcon className="hidden sm:block" />
              <span className="truncate">Deliveries</span>
            </TabsTrigger>
            <TabsTrigger value="labour_work" className="min-w-0 px-2 py-1.5 sm:px-3">
              <CalendarClockIcon className="hidden sm:block" />
              <span className="truncate">Day-Wages</span>
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleExport("csv")}
            >
              <DownloadIcon data-icon="inline-start" />
              CSV
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleExport("xlsx")}
            >
              <DownloadIcon data-icon="inline-start" />
              XLSX
            </Button>
            <Button type="button" onClick={openAddDialog}>
              <PlusIcon data-icon="inline-start" />
              {activeTab === "token"
                ? "Add Token"
                : activeTab === "delivery"
                  ? "Add Delivery"
                  : "Add Day-Wage"}
            </Button>
          </div>
        </div>

        <TabsContent value="token">
          <Card>
            <CardHeader>
              <CardTitle>Daily Brick Manufacturing Tokens</CardTitle>
              <CardDescription>
                Daily production tokens linked to configured labour manufacturing rates.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={5} rows={4} />
              ) : tokens.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <FactoryIcon />
                    </EmptyMedia>
                    <EmptyTitle>No manufacturing tokens yet</EmptyTitle>
                    <EmptyDescription>
                      Click &ldquo;Add Token&rdquo; to log daily brick production.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date &amp; Shift</TableHead>
                      <TableHead>Brick Type</TableHead>
                      <TableHead>Qty &amp; Cement</TableHead>
                      <TableHead>Labours</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tokens.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="whitespace-nowrap">
                          <div>{row.workDate}</div>
                          <Badge variant="outline" className="mt-1">
                            {row.shift}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium">{row.brickType}</TableCell>
                        <TableCell className="font-mono text-xs">
                          <div>{row.quantity.toLocaleString()} pcs</div>
                          <div className="text-muted-foreground">
                            {row.cementBagsUsed} bags
                          </div>
                        </TableCell>
                        <TableCell className="max-w-44 text-xs text-muted-foreground">
                          {row.labours || "—"}
                        </TableCell>
                        <TableCell className="font-mono">{formatMoney(row.totalAmount)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete token ${row.brickType}`}
                            onClick={() =>
                              setDeletingItem({
                                kind: "token",
                                id: row.id,
                                label: `${row.brickType} (${row.workDate})`,
                              })
                            }
                          >
                            <Trash2Icon />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="delivery">
          <Card>
            <CardHeader>
              <CardTitle>Bricks Delivery</CardTitle>
              <CardDescription>
                Brick dispatches with configured delivery labour rates.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={5} rows={4} />
              ) : deliveries.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <TruckIcon />
                    </EmptyMedia>
                    <EmptyTitle>No brick deliveries yet</EmptyTitle>
                    <EmptyDescription>
                      Click &ldquo;Add Delivery&rdquo; to record brick dispatches.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Destination</TableHead>
                      <TableHead>Brick Type</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {deliveries.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="whitespace-nowrap">{row.deliveryDate}</TableCell>
                        <TableCell className="font-medium">{row.destination}</TableCell>
                        <TableCell>{row.brickType}</TableCell>
                        <TableCell className="font-mono">{row.quantity.toLocaleString()}</TableCell>
                        <TableCell className="font-mono">{formatMoney(row.totalAmount)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete delivery ${row.destination}`}
                            onClick={() =>
                              setDeletingItem({
                                kind: "delivery",
                                id: row.id,
                                label: `${row.destination} (${row.deliveryDate})`,
                              })
                            }
                          >
                            <Trash2Icon />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="labour_work">
          <Card>
            <CardHeader>
              <CardTitle>Day-Wage Labour Works</CardTitle>
              <CardDescription>
                Daily wage attendance and work logs mapped to Settings day-wage roles.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={5} rows={4} />
              ) : labourWorks.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CalendarClockIcon />
                    </EmptyMedia>
                    <EmptyTitle>No day-wage entries yet</EmptyTitle>
                    <EmptyDescription>
                      Click &ldquo;Add Day-Wage&rdquo; to log daily labour work.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Worker</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Days</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {labourWorks.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="whitespace-nowrap">{row.workDate}</TableCell>
                        <TableCell className="font-medium">{row.workerName}</TableCell>
                        <TableCell>
                          <Badge variant="info">{row.labourRole}</Badge>
                        </TableCell>
                        <TableCell className="font-mono">{row.daysWorked}</TableCell>
                        <TableCell className="font-mono">{formatMoney(row.totalAmount)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete labour work ${row.workerName}`}
                            onClick={() =>
                              setDeletingItem({
                                kind: "labour_work",
                                id: row.id,
                                label: `${row.workerName} (${row.workDate})`,
                              })
                            }
                          >
                            <Trash2Icon />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isAddOpen} onOpenChange={(open) => !isSubmitting && setIsAddOpen(open)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {activeTab === "token"
                ? "Log Brick Manufacturing Token"
                : activeTab === "delivery"
                  ? "Log Brick Delivery"
                  : "Log Day-Wage Labour Work"}
            </DialogTitle>
            <DialogDescription>
              Select a configured rate from Settings or enter a custom rate.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAdd} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="mfg-date">Date</FieldLabel>
                <Input
                  id="mfg-date"
                  type="date"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  required
                />
              </Field>

              {activeTab === "token" && (
                <Field>
                  <FieldLabel htmlFor="mfg-shift">Shift</FieldLabel>
                  <Select
                    items={SHIFT_ITEMS}
                    value={shiftInput}
                    onValueChange={(v) => {
                      if (v) setShiftInput(v)
                    }}
                  >
                    <SelectTrigger id="mfg-shift" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {SHIFT_ITEMS.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              )}

              {activeTab === "delivery" && (
                <Field>
                  <FieldLabel htmlFor="mfg-destination">Destination</FieldLabel>
                  <Input
                    id="mfg-destination"
                    value={destinationInput}
                    onChange={(e) => setDestinationInput(e.target.value)}
                    placeholder="Project or Dealer name"
                    required
                  />
                </Field>
              )}

              {activeTab === "labour_work" && (
                <Field>
                  <FieldLabel htmlFor="mfg-worker">Worker Name</FieldLabel>
                  <Input
                    id="mfg-worker"
                    value={workerNameInput}
                    onChange={(e) => setWorkerNameInput(e.target.value)}
                    placeholder="Worker full name"
                    required
                  />
                </Field>
              )}

              <Field>
                <FieldLabel htmlFor="mfg-type">
                  {activeTab === "labour_work" ? "Labour Role" : "Brick Type"}
                </FieldLabel>
                {activeSelectItems.length > 0 ? (
                  <Select
                    items={activeSelectItems}
                    value={typeInput || null}
                    onValueChange={handleTypeSelect}
                  >
                    <SelectTrigger id="mfg-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {activeSelectItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id="mfg-type"
                    value={typeInput}
                    onChange={(e) => setTypeInput(e.target.value)}
                    placeholder={
                      activeTab === "labour_work"
                        ? "e.g. Full Day, Half Day"
                        : "e.g. Red Clay Brick"
                    }
                    required
                  />
                )}
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel htmlFor="mfg-qty">
                    {activeTab === "labour_work" ? "Days Worked" : "Quantity (pcs)"}
                  </FieldLabel>
                  <Input
                    id="mfg-qty"
                    type="number"
                    min={activeTab === "labour_work" ? "0.5" : "1"}
                    step={activeTab === "labour_work" ? "0.5" : "1"}
                    value={qtyOrDaysInput}
                    onChange={(e) => setQtyOrDaysInput(e.target.value)}
                    required
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="mfg-rate">
                    {activeTab === "labour_work" ? "Rate / Day" : "Rate / Brick"}
                  </FieldLabel>
                  <Input
                    id="mfg-rate"
                    type="number"
                    min="0"
                    step="0.01"
                    value={rateInput}
                    onChange={(e) => setRateInput(e.target.value)}
                    required
                  />
                </Field>
              </div>

              {activeTab === "token" && (
                <>
                  <Field>
                    <FieldLabel htmlFor="mfg-cement-bags">
                      Cement Bags Used
                    </FieldLabel>
                    <Input
                      id="mfg-cement-bags"
                      type="number"
                      min="0"
                      step="1"
                      value={cementBagsInput}
                      onChange={(e) => setCementBagsInput(e.target.value)}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="mfg-labour-input">
                      Labours
                    </FieldLabel>
                    <div className="flex gap-2">
                      {labourProfiles.length > 0 && (
                        <Select
                          items={[
                            { value: null, label: "Pick labour" },
                            ...labourProfiles,
                          ]}
                          value={null}
                          onValueChange={(val) => {
                            if (val) addLabourToList(val)
                          }}
                        >
                          <SelectTrigger className="w-40 shrink-0">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {labourProfiles.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                  {item.label}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      )}
                      <Input
                        id="mfg-labour-input"
                        value={labourNameInput}
                        onChange={(e) => setLabourNameInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault()
                            addLabourToList(labourNameInput)
                          }
                        }}
                        placeholder="Add labour name"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Add labour"
                        onClick={() => addLabourToList(labourNameInput)}
                      >
                        <PlusIcon />
                      </Button>
                    </div>
                    {tokenLabours.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {tokenLabours.map((name) => (
                          <Badge key={name} variant="secondary">
                            <span>{name}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${name}`}
                              onClick={() =>
                                setTokenLabours((prev) =>
                                  prev.filter((n) => n !== name)
                                )
                              }
                            >
                              <XIcon className="size-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </Field>
                </>
              )}

              <Field>
                <FieldLabel htmlFor="mfg-notes">Notes (optional)</FieldLabel>
                <Input
                  id="mfg-notes"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Optional remarks"
                />
              </Field>
            </FieldGroup>

            {formError && (
              <FieldDescription className="text-destructive">
                {formError}
              </FieldDescription>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => setIsAddOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                <PlusIcon data-icon="inline-start" />
                {isSubmitting ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deletingItem)}
        onOpenChange={(open) => !open && setDeletingItem(null)}
        title={`Delete ${deletingItem?.label ?? "entry"}?`}
        description="This manufacturing entry will be permanently removed. This action cannot be undone."
        isDeleting={isDeleting}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
