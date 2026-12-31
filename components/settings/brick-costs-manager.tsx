"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  CalendarClockIcon,
  FactoryIcon,
  PlusIcon,
  TruckIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import { DataTable } from "@/components/ui/data-table"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type {
  BrickCostCategory,
  BrickCostRecord,
  LabourDayWageRecord,
  TransportDriverRateRecord,
} from "@/lib/settings/brick-costs"

type VehicleOption = {
  id: string
  registrationNo: string
  vehicleType: string
  isActive: boolean
}

function formatCurrency(value: number) {
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })}`
}

export function BrickCostsManager() {
  const [activeTab, setActiveTab] =
    React.useState<BrickCostCategory>("manufacturing")
  const [manufacturing, setManufacturing] = React.useState<BrickCostRecord[]>(
    []
  )
  const [delivery, setDelivery] = React.useState<BrickCostRecord[]>([])
  const [dayWages, setDayWages] = React.useState<LabourDayWageRecord[]>([])
  const [transportRates, setTransportRates] = React.useState<
    TransportDriverRateRecord[]
  >([])
  const [vehicles, setVehicles] = React.useState<VehicleOption[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const submitLockRef = React.useRef(false)
  const [error, setError] = React.useState<string | null>(null)
  const [setupRequired, setSetupRequired] = React.useState(false)

  // Add dialog state
  const [isAddOpen, setIsAddOpen] = React.useState(false)
  const [labelInput, setLabelInput] = React.useState("")
  const [workTypeInput, setWorkTypeInput] = React.useState("Ground Floor")
  const [amountInput, setAmountInput] = React.useState("")
  const [formError, setFormError] = React.useState<string | null>(null)

  // Edit dialog state
  const [editingItem, setEditingItem] = React.useState<{
    category: BrickCostCategory
    id: string
    label: string
    workType?: string
    amount: number
    isActive: boolean
  } | null>(null)
  const [editLabel, setEditLabel] = React.useState("")
  const [editWorkType, setEditWorkType] = React.useState("Ground Floor")
  const [editAmount, setEditAmount] = React.useState("")

  // Delete confirmation dialog state
  const [deletingItem, setDeletingItem] = React.useState<{
    category: BrickCostCategory
    id: string
    label: string
  } | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false

    async function fetchInitialCosts() {
      try {
        const response = await fetch("/api/settings/brick-costs")
        const data = (await response.json()) as {
          manufacturing?: BrickCostRecord[]
          delivery?: BrickCostRecord[]
          dayWages?: LabourDayWageRecord[]
          transportRates?: TransportDriverRateRecord[]
          vehicles?: VehicleOption[]
          error?: string
          setupRequired?: boolean
        }

        if (cancelled) return

        if (!response.ok) {
          setSetupRequired(Boolean(data.setupRequired))
          setError(data.error ?? "Failed to load cost settings.")
          return
        }

        setSetupRequired(false)
        setManufacturing(data.manufacturing ?? [])
        setDelivery(data.delivery ?? [])
        setDayWages(data.dayWages ?? [])
        setTransportRates(data.transportRates ?? [])
        setVehicles(data.vehicles ?? [])
      } catch {
        if (!cancelled) {
          setError("Network error while loading cost settings.")
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void fetchInitialCosts()

    return () => {
      cancelled = true
    }
  }, [])

  const vehicleSelectItems = React.useMemo(() => {
    const byType = new Map<string, { value: string; regs: string[] }>()
    for (const v of vehicles) {
      if (!v.isActive) continue
      const type = v.vehicleType.trim()
      if (!type) continue
      const key = type.toLowerCase()
      const existing = byType.get(key)
      if (existing) {
        existing.regs.push(v.registrationNo)
      } else {
        byType.set(key, { value: type, regs: [v.registrationNo] })
      }
    }
    return Array.from(byType.values()).map((entry) => ({
      value: entry.value,
      label: `${entry.value} (${entry.regs.join(", ")})`,
    }))
  }, [vehicles])

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLockRef.current || isSubmitting) return
    setFormError(null)

    const trimmedLabel = labelInput.trim()
    const numericAmount = Number(amountInput)
    if (!trimmedLabel) {
      setFormError(
        activeTab === "day_wage"
          ? "Enter a labour role or type (e.g., Mason, Helper, Daily Labour)."
          : activeTab === "transport_rate"
            ? "Enter a vehicle or load type (e.g., Tractor, Tipper, JCB)."
            : "Enter a brick type (e.g., Red Clay, Fly Ash, Solid Block)."
      )
      return
    }
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      setFormError(
        activeTab === "day_wage"
          ? "Enter a valid non-negative cost per day."
          : activeTab === "transport_rate"
            ? "Enter a valid non-negative cost per load."
            : "Enter a valid non-negative cost per brick."
      )
      return
    }

    submitLockRef.current = true
    setIsSubmitting(true)
    try {
      const response = await fetch("/api/settings/brick-costs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: activeTab,
          label: trimmedLabel,
          ...(activeTab === "delivery"
            ? { workType: workTypeInput.trim() || "Ground Floor" }
            : {}),
          amount: numericAmount,
        }),
      })
      const data = (await response.json()) as {
        item?:
        | BrickCostRecord
        | LabourDayWageRecord
        | TransportDriverRateRecord
        error?: string
      }

      if (!response.ok || !data.item) {
        setFormError(data.error ?? "Could not save cost setting.")
        return
      }

      if (activeTab === "day_wage") {
        const saved = data.item as LabourDayWageRecord
        setDayWages((prev) =>
          [...prev, saved].sort((a, b) =>
            a.labourRole.localeCompare(b.labourRole)
          )
        )
      } else if (activeTab === "transport_rate") {
        const saved = data.item as TransportDriverRateRecord
        setTransportRates((prev) =>
          [...prev, saved].sort((a, b) =>
            a.vehicleType.localeCompare(b.vehicleType)
          )
        )
      } else if (activeTab === "manufacturing") {
        const saved = data.item as BrickCostRecord
        setManufacturing((prev) =>
          [...prev, saved].sort((a, b) =>
            a.brickType.localeCompare(b.brickType)
          )
        )
      } else {
        const saved = data.item as BrickCostRecord
        setDelivery((prev) =>
          [...prev, saved].sort((a, b) =>
            a.brickType.localeCompare(b.brickType)
          )
        )
      }

      setLabelInput("")
      setWorkTypeInput("Ground Floor")
      setAmountInput("")
      setIsAddOpen(false)
    } catch {
      setFormError("Failed to save cost setting.")
    } finally {
      submitLockRef.current = false
      setIsSubmitting(false)
    }
  }

  function openEditDialog(
    category: BrickCostCategory,
    item: {
      id: string
      label: string
      workType?: string
      amount: number
      isActive: boolean
    }
  ) {
    setEditingItem({ category, ...item })
    setEditLabel(item.label)
    setEditWorkType(item.workType ?? "Ground Floor")
    setEditAmount(String(item.amount))
  }

  async function handleUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingItem || submitLockRef.current || isSubmitting) return

    const numericAmount = Number(editAmount)
    if (
      !editLabel.trim() ||
      !Number.isFinite(numericAmount) ||
      numericAmount < 0
    ) {
      return
    }

    submitLockRef.current = true
    setIsSubmitting(true)
    try {
      const response = await fetch("/api/settings/brick-costs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingItem.id,
          category: editingItem.category,
          label: editLabel.trim(),
          ...(editingItem.category === "delivery"
            ? { workType: editWorkType.trim() || "Ground Floor" }
            : {}),
          amount: numericAmount,
          isActive: editingItem.isActive,
        }),
      })
      const data = (await response.json()) as {
        item?:
        | BrickCostRecord
        | LabourDayWageRecord
        | TransportDriverRateRecord
        error?: string
      }

      if (!response.ok || !data.item) {
        setError(data.error ?? "Failed to update cost setting.")
        return
      }

      if (editingItem.category === "day_wage") {
        const updated = data.item as LabourDayWageRecord
        setDayWages((prev) =>
          prev
            .map((row) => (row.id === updated.id ? updated : row))
            .sort((a, b) => a.labourRole.localeCompare(b.labourRole))
        )
      } else if (editingItem.category === "transport_rate") {
        const updated = data.item as TransportDriverRateRecord
        setTransportRates((prev) =>
          prev
            .map((row) => (row.id === updated.id ? updated : row))
            .sort((a, b) => a.vehicleType.localeCompare(b.vehicleType))
        )
      } else if (editingItem.category === "manufacturing") {
        const updated = data.item as BrickCostRecord
        setManufacturing((prev) =>
          prev
            .map((row) => (row.id === updated.id ? updated : row))
            .sort((a, b) => a.brickType.localeCompare(b.brickType))
        )
      } else {
        const updated = data.item as BrickCostRecord
        setDelivery((prev) =>
          prev
            .map((row) => (row.id === updated.id ? updated : row))
            .sort((a, b) => a.brickType.localeCompare(b.brickType))
        )
      }

      setEditingItem(null)
    } catch {
      setError("Failed to update cost setting.")
    } finally {
      submitLockRef.current = false
      setIsSubmitting(false)
    }
  }

  async function confirmDelete() {
    if (!deletingItem) return

    setIsDeleting(true)
    try {
      const response = await fetch(
        `/api/settings/brick-costs?id=${encodeURIComponent(deletingItem.id)}&category=${deletingItem.category}`,
        { method: "DELETE" }
      )
      if (!response.ok) {
        const data = (await response.json()) as { error?: string }
        setError(data.error ?? "Failed to delete entry.")
        return
      }

      if (deletingItem.category === "day_wage") {
        setDayWages((prev) => prev.filter((item) => item.id !== deletingItem.id))
      } else if (deletingItem.category === "transport_rate") {
        setTransportRates((prev) =>
          prev.filter((item) => item.id !== deletingItem.id)
        )
      } else if (deletingItem.category === "manufacturing") {
        setManufacturing((prev) =>
          prev.filter((item) => item.id !== deletingItem.id)
        )
      } else {
        setDelivery((prev) => prev.filter((item) => item.id !== deletingItem.id))
      }

      setDeletingItem(null)
    } catch {
      setError("Failed to delete cost setting.")
    } finally {
      setIsDeleting(false)
    }
  }

  async function handleBulkDelete(
    category: BrickCostCategory,
    rowsToDelete: Array<{ id: string }>
  ) {
    const ids = rowsToDelete.map((r) => r.id)
    const results = await Promise.all(
      ids.map((id) =>
        fetch(
          `/api/settings/brick-costs?id=${encodeURIComponent(id)}&category=${category}`,
          { method: "DELETE" }
        )
      )
    )
    const deletedIds = new Set(
      ids.filter((_, idx) => results[idx]?.ok)
    )
    if (deletedIds.size === 0) return

    if (category === "day_wage") {
      setDayWages((prev) => prev.filter((item) => !deletedIds.has(item.id)))
    } else if (category === "transport_rate") {
      setTransportRates((prev) =>
        prev.filter((item) => !deletedIds.has(item.id))
      )
    } else if (category === "manufacturing") {
      setManufacturing((prev) =>
        prev.filter((item) => !deletedIds.has(item.id))
      )
    } else {
      setDelivery((prev) => prev.filter((item) => !deletedIds.has(item.id)))
    }
  }

  const avgManufacturing =
    manufacturing.length > 0
      ? manufacturing.reduce((sum, item) => sum + item.costPerBrick, 0) /
      manufacturing.length
      : 0

  const avgDelivery =
    delivery.length > 0
      ? delivery.reduce((sum, item) => sum + item.costPerBrick, 0) /
      delivery.length
      : 0

  const avgDayWage =
    dayWages.length > 0
      ? dayWages.reduce((sum, item) => sum + item.costPerDay, 0) /
      dayWages.length
      : 0

  function renderCostTable(
    category: BrickCostCategory,
    rows: Array<{
      id: string
      label: string
      workType?: string
      amount: number
      isActive: boolean
    }>
  ) {
    if (isLoading) {
      return <TableSkeleton columns={4} rows={4} />
    }

    if (rows.length === 0) {
      return (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              {category === "manufacturing" ? (
                <FactoryIcon />
              ) : category === "delivery" ? (
                <TruckIcon />
              ) : (
                <CalendarClockIcon />
              )}
            </EmptyMedia>
            <EmptyTitle>
              {category === "manufacturing"
                ? "No labour manufacturing costs configured"
                : category === "delivery"
                  ? "No labour delivery costs configured"
                  : category === "transport_rate"
                    ? "No transport load rates configured"
                    : "No labour day-wage rates configured"}
            </EmptyTitle>
            <EmptyDescription>
              {category === "day_wage"
                ? "Add a labour role and cost per day above to track daily wage expenses."
                : category === "transport_rate"
                  ? "Add a vehicle type (e.g. Tractor = 150) and cost per load."
                  : "Add a brick type and cost per brick above to use it in project costing and exports."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )
    }

    const labelTitle =
      category === "day_wage"
        ? "Labour Role"
        : category === "transport_rate"
          ? "Vehicle / Load Type"
          : "Bricks Type"
    const amountTitle =
      category === "day_wage"
        ? "Cost per Day"
        : category === "transport_rate"
          ? "Cost per Load"
          : "Cost per Brick"

    return (
      <DataTable
        data={rows}
        getRowId={(row) => row.id}
        searchPlaceholder={`Search ${labelTitle.toLowerCase()}...`}
        filterOptions={[
          { value: "active", label: "Active" },
          { value: "inactive", label: "Inactive" },
        ]}
        getFilterCategory={(row) => (row.isActive ? "active" : "inactive")}
        columns={[
          {
            id: "label",
            header: labelTitle,
            sortValue: (row) => row.label,
            filterValue: (row) => row.label,
            className: "font-medium",
            cell: (row) => row.label,
          },
          ...(category === "delivery"
            ? [
                {
                  id: "workType",
                  header: "Unload / Work",
                  sortValue: (row: (typeof rows)[number]) =>
                    row.workType ?? "Ground Floor",
                  filterValue: (row: (typeof rows)[number]) =>
                    row.workType ?? "Ground Floor",
                  cell: (row: (typeof rows)[number]) => (
                    <Badge variant="outline">
                      {row.workType ?? "Ground Floor"}
                    </Badge>
                  ),
                },
              ]
            : []),
          {
            id: "amount",
            header: amountTitle,
            sortValue: (row) => row.amount,
            filterValue: (row) => String(row.amount),
            className: "font-mono",
            cell: (row) => formatCurrency(row.amount),
          },
          {
            id: "status",
            header: "Status",
            sortValue: (row) => (row.isActive ? "Active" : "Inactive"),
            cell: (row) => (
              <Badge variant={row.isActive ? "success" : "secondary"}>
                {row.isActive ? "Active" : "Inactive"}
              </Badge>
            ),
          },
        ]}
        getViewDetails={(row) => ({
          title:
            category === "delivery"
              ? `${row.label} (${row.workType ?? "Ground Floor"})`
              : row.label,
          fields: [
            { label: labelTitle, value: row.label },
            ...(category === "delivery"
              ? [
                  {
                    label: "Unload / Work",
                    value: row.workType ?? "Ground Floor",
                  },
                ]
              : []),
            { label: amountTitle, value: formatCurrency(row.amount) },
            { label: "Status", value: row.isActive ? "Active" : "Inactive" },
          ],
        })}
        onEdit={(row) => openEditDialog(category, row)}
        onDelete={(row) =>
          setDeletingItem({
            category,
            id: row.id,
            label: row.label,
          })
        }
        onBulkDelete={(selectedRows) =>
          handleBulkDelete(category, selectedRows)
        }
        exportFileName={`atl-settings-${category}`}
      />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant={setupRequired ? "default" : "destructive"}>
          <AlertCircleIcon />
          <AlertTitle>
            {setupRequired
              ? "Database connection required"
              : "Could not load settings"}
          </AlertTitle>
          <AlertDescription>
            {setupRequired
              ? "Configure TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in .env.local and run `bun run db:push` to persist cost settings."
              : error}
          </AlertDescription>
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
                <span>Labour Manufacturing</span>
                <FactoryIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{manufacturing.length} Brick Types</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Avg labour cost: {formatCurrency(avgManufacturing)} / brick
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Labour Day-Wage</span>
                <CalendarClockIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{dayWages.length} Roles</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Avg day-wage: {formatCurrency(avgDayWage)} / day
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Labour Delivery</span>
                <TruckIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{delivery.length} Brick Types</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Avg delivery labour: {formatCurrency(avgDelivery)} / brick
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs
        value={activeTab}
        className="flex flex-col gap-4"
        onValueChange={(value) => {
          setActiveTab(value as BrickCostCategory)
          setFormError(null)
          setLabelInput("")
          setAmountInput("")
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="grid h-auto w-full grid-cols-4 sm:inline-flex sm:h-8 sm:w-fit">
            <TabsTrigger value="manufacturing" className="min-w-0 px-2 py-1.5 sm:px-2.5">
              <FactoryIcon className="hidden sm:block" />
              <span className="truncate">
                <span className="sm:hidden">Mfg.</span>
                <span className="hidden sm:inline">Manufacturing</span>
              </span>
            </TabsTrigger>
            <TabsTrigger value="day_wage" className="min-w-0 px-2 py-1.5 sm:px-2.5">
              <CalendarClockIcon className="hidden sm:block" />
              <span className="truncate">
                <span className="sm:hidden">Wage</span>
                <span className="hidden sm:inline">Day-Wage</span>
              </span>
            </TabsTrigger>
            <TabsTrigger value="delivery" className="min-w-0 px-2 py-1.5 sm:px-2.5">
              <TruckIcon className="hidden sm:block" />
              <span className="truncate">
                <span className="sm:hidden">Deliv.</span>
                <span className="hidden sm:inline">Delivery</span>
              </span>
            </TabsTrigger>
            <TabsTrigger value="transport_rate" className="min-w-0 px-2 py-1.5 sm:px-2.5">
              <TruckIcon className="hidden sm:block" />
              <span className="truncate">
                <span className="sm:hidden">Load</span>
                <span className="hidden sm:inline">Driver Load</span>
              </span>
            </TabsTrigger>
          </TabsList>

          <Button
            type="button"
            disabled={isLoading || setupRequired}
            className="w-full sm:w-auto"
            onClick={() => {
              setFormError(null)
              setIsAddOpen(true)
            }}
          >
            <PlusIcon data-icon="inline-start" />
            {activeTab === "manufacturing"
              ? "Add Manufacturing Rate"
              : activeTab === "day_wage"
                ? "Add Day-Wage Rate"
                : activeTab === "transport_rate"
                  ? "Add Driver Load Rate"
                  : "Add Delivery Rate"}
          </Button>
        </div>

        <TabsContent value="manufacturing">
          <Card>
            <CardHeader>
              <CardTitle>Labour Manufacturing Costs (Per Brick)</CardTitle>
              <CardDescription>
                Per-brick labour manufacturing cost configured by brick type.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {renderCostTable(
                "manufacturing",
                manufacturing.map((item) => ({
                  id: item.id,
                  label: item.brickType,
                  amount: item.costPerBrick,
                  isActive: item.isActive,
                }))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="day_wage">
          <Card>
            <CardHeader>
              <CardTitle>Labour Day-Wage Rates (Per Day)</CardTitle>
              <CardDescription>
                Daily labour wage cost per day configured by role.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {renderCostTable(
                "day_wage",
                dayWages.map((item) => ({
                  id: item.id,
                  label: item.labourRole,
                  amount: item.costPerDay,
                  isActive: item.isActive,
                }))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="delivery">
          <Card>
            <CardHeader>
              <CardTitle>Labour Delivery Costs (Per Brick)</CardTitle>
              <CardDescription>
                Per-brick labour delivery cost configured by brick type.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {renderCostTable(
                "delivery",
                delivery.map((item) => ({
                  id: item.id,
                  label: item.brickType,
                  workType: item.workType ?? "Ground Floor",
                  amount: item.costPerBrick,
                  isActive: item.isActive,
                }))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transport_rate">
          <Card>
            <CardHeader>
              <CardTitle>Transport Driver Load Rates (Per Load)</CardTitle>
              <CardDescription>
                Per-load driver payout rates (e.g. Tractor = 150) used for
                granite slurry, brick deliveries, and raw material loads.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {renderCostTable(
                "transport_rate",
                transportRates.map((item) => ({
                  id: item.id,
                  label: item.vehicleType,
                  amount: item.costPerLoad,
                  isActive: item.isActive,
                }))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={isAddOpen}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) {
            setIsAddOpen(false)
            setFormError(null)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {activeTab === "manufacturing"
                ? "Add Labour Manufacturing Cost"
                : activeTab === "day_wage"
                  ? "Add Labour Day-Wage Rate"
                  : activeTab === "transport_rate"
                    ? "Add Transport Driver Load Rate"
                    : "Add Labour Delivery Cost"}
            </DialogTitle>
            <DialogDescription>
              {activeTab === "manufacturing"
                ? "Configure per-brick labour manufacturing cost for a brick type."
                : activeTab === "day_wage"
                  ? "Configure daily wage cost per day for a labour role."
                  : activeTab === "transport_rate"
                    ? "Configure driver payout per load (e.g. Tractor = 150)."
                    : "Configure per-brick labour delivery cost for a brick type."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAdd} className="flex flex-col gap-4">
            <FieldGroup>
              <Field data-invalid={Boolean(formError) || undefined}>
                <FieldLabel htmlFor="cost-label-input">
                  {activeTab === "day_wage"
                    ? "Labour Role"
                    : activeTab === "transport_rate"
                      ? "Vehicle / Load Type"
                      : "Bricks Type"}
                </FieldLabel>
                {activeTab === "delivery" && manufacturing.length > 0 ? (
                  <Select
                    items={[
                      { value: null, label: "Select manufacturing brick type" },
                      ...manufacturing.map((m) => ({
                        value: m.brickType,
                        label: m.brickType,
                      })),
                    ]}
                    value={labelInput || null}
                    onValueChange={(val) => setLabelInput(val ?? "")}
                  >
                    <SelectTrigger id="cost-label-input" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {manufacturing.map((m) => (
                          <SelectItem key={m.id} value={m.brickType}>
                            {m.brickType}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                ) : activeTab === "transport_rate" &&
                  vehicleSelectItems.length > 0 ? (
                  <Select
                    items={[
                      { value: null, label: "Select vehicle" },
                      ...vehicleSelectItems,
                    ]}
                    value={labelInput || null}
                    onValueChange={(val) => setLabelInput(val ?? "")}
                  >
                    <SelectTrigger id="cost-label-input" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {vehicleSelectItems.map((v) => (
                          <SelectItem key={v.value} value={v.value}>
                            {v.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id="cost-label-input"
                    placeholder={
                      activeTab === "day_wage"
                        ? "e.g. Kiln Operator, Mason, Helper"
                        : activeTab === "transport_rate"
                          ? "e.g. Tractor, Tipper, JCB"
                          : "e.g. Red Clay Brick"
                    }
                    value={labelInput}
                    aria-invalid={Boolean(formError) || undefined}
                    onChange={(e) => setLabelInput(e.target.value)}
                  />
                )}
              </Field>

              {activeTab === "delivery" && (
                <Field>
                  <FieldLabel htmlFor="cost-work-type-input">
                    Unload / Work Type
                  </FieldLabel>
                  <Input
                    id="cost-work-type-input"
                    placeholder="e.g. Ground Floor, First Floor, Second Floor"
                    value={workTypeInput}
                    onChange={(e) => setWorkTypeInput(e.target.value)}
                    required
                  />
                </Field>
              )}

              <Field data-invalid={Boolean(formError) || undefined}>
                <FieldLabel htmlFor="cost-amount-input">
                  {activeTab === "day_wage"
                    ? "Cost per Day"
                    : activeTab === "transport_rate"
                      ? "Cost per Load"
                      : "Cost per Brick"}
                </FieldLabel>
                <Input
                  id="cost-amount-input"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={amountInput}
                  aria-invalid={Boolean(formError) || undefined}
                  onChange={(e) => setAmountInput(e.target.value)}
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
              <Button type="submit" disabled={isSubmitting || setupRequired}>
                <PlusIcon data-icon="inline-start" />
                {isSubmitting ? "Saving..." : "Save Rate"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingItem)}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setEditingItem(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingItem?.category === "manufacturing"
                ? "Edit Labour Manufacturing Cost"
                : editingItem?.category === "day_wage"
                  ? "Edit Labour Day-Wage Rate"
                  : editingItem?.category === "transport_rate"
                    ? "Edit Transport Driver Load Rate"
                    : "Edit Labour Delivery Cost"}
            </DialogTitle>
            <DialogDescription>
              {editingItem?.category === "day_wage"
                ? "Update the labour role or cost per day."
                : editingItem?.category === "transport_rate"
                  ? "Update the vehicle type or cost per load."
                  : "Update the brick type name or cost per brick."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpdate} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="edit-cost-label">
                  {editingItem?.category === "day_wage"
                    ? "Labour Role"
                    : editingItem?.category === "transport_rate"
                      ? "Vehicle / Load Type"
                      : "Bricks Type"}
                </FieldLabel>
                {editingItem?.category === "transport_rate" &&
                vehicleSelectItems.length > 0 ? (
                  <Select
                    items={[
                      ...(editLabel &&
                      !vehicleSelectItems.some((v) => v.value === editLabel)
                        ? [{ value: editLabel, label: editLabel }]
                        : []),
                      ...vehicleSelectItems,
                    ]}
                    value={editLabel || null}
                    onValueChange={(val) => setEditLabel(val ?? "")}
                  >
                    <SelectTrigger id="edit-cost-label" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {editLabel &&
                          !vehicleSelectItems.some(
                            (v) => v.value === editLabel
                          ) && (
                            <SelectItem value={editLabel}>
                              {editLabel}
                            </SelectItem>
                          )}
                        {vehicleSelectItems.map((v) => (
                          <SelectItem key={v.value} value={v.value}>
                            {v.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id="edit-cost-label"
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    required
                  />
                )}
              </Field>
              {editingItem?.category === "delivery" && (
                <Field>
                  <FieldLabel htmlFor="edit-cost-work-type">
                    Unload / Work Type
                  </FieldLabel>
                  <Input
                    id="edit-cost-work-type"
                    value={editWorkType}
                    onChange={(e) => setEditWorkType(e.target.value)}
                    required
                  />
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor="edit-cost-amount">
                  {editingItem?.category === "day_wage"
                    ? "Cost per Day"
                    : editingItem?.category === "transport_rate"
                      ? "Cost per Load"
                      : "Cost per Brick"}
                </FieldLabel>
                <Input
                  id="edit-cost-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  required
                />
              </Field>
            </FieldGroup>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingItem(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Updating..." : "Update"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deletingItem)}
        onOpenChange={(open) => {
          if (!open) setDeletingItem(null)
        }}
        title={`Delete ${deletingItem?.label ?? ""}?`}
        description={`This will permanently remove "${deletingItem?.label ?? ""}" from ${deletingItem?.category === "manufacturing"
          ? "Labour Manufacturing"
          : deletingItem?.category === "day_wage"
            ? "Labour Day-Wage"
            : deletingItem?.category === "transport_rate"
              ? "Transport Driver Load"
              : "Labour Delivery"
          } rates. This action cannot be undone.`}
        isDeleting={isDeleting}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
