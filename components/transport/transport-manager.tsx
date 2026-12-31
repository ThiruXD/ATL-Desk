"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  Building2Icon,
  CheckIcon,
  PlusIcon,
  TruckIcon,
  UserIcon,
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
import { DataTable } from "@/components/ui/data-table"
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
import type { TransportDriverRateRecord } from "@/lib/settings/brick-costs"

type TransportTab = "loads" | "factories" | "drivers" | "vehicles"
type LoadType = "slurry_haulage" | "project_brick_delivery" | "raw_material"

interface FactoryRow {
  id: string
  name: string
  contactName: string | null
  phone: string | null
  address: string | null
  isActive: boolean
}

interface DriverRow {
  id: string
  name: string
  phone: string | null
  licenseNo: string | null
  isActive: boolean
}

interface VehicleRow {
  id: string
  registrationNo: string
  vehicleType: string
  assignedDriverId: string | null
  isActive: boolean
}

interface LoadRow {
  id: string
  loadDate: string
  loadType: LoadType
  graniteFactoryId: string | null
  projectId: string | null
  driverId: string | null
  vehicleId: string | null
  loadCount: number
  driverRatePerLoad: number
  driverTotalPayout: number
  brickType: string | null
  brickQuantity: number | null
  materialName: string | null
  quantityTons: number | null
  quantityBags: number | null
  settlementStatus: "pending" | "settled"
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

const LOAD_TYPE_ITEMS = [
  { value: "slurry_haulage", label: "Granite Slurry Haulage" },
  { value: "project_brick_delivery", label: "Own-Project Brick Delivery" },
  { value: "raw_material", label: "Raw Material Load (Tons / Bags)" },
]

export function TransportManager() {
  const [activeTab, setActiveTab] = React.useState<TransportTab>("loads")
  const [factories, setFactories] = React.useState<FactoryRow[]>([])
  const [drivers, setDrivers] = React.useState<DriverRow[]>([])
  const [vehicles, setVehicles] = React.useState<VehicleRow[]>([])
  const [loads, setLoads] = React.useState<LoadRow[]>([])
  const [projects, setProjects] = React.useState<
    Array<{ id: string; name: string }>
  >([])
  const [driverRates, setDriverRates] = React.useState<
    TransportDriverRateRecord[]
  >([])
  const [factoryFilter, setFactoryFilter] = React.useState<string>("all")
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const submitLockRef = React.useRef(false)
  const [error, setError] = React.useState<string | null>(null)
  const [formError, setFormError] = React.useState<string | null>(null)

  // Add / Edit Dialogs
  const [isAddOpen, setIsAddOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)

  // Factory / Driver / Vehicle fields
  const [entityName, setEntityName] = React.useState("")
  const [entityPhone, setEntityPhone] = React.useState("")
  const [entityExtra, setEntityExtra] = React.useState("")
  const [entityDriverId, setEntityDriverId] = React.useState("")

  // Load fields
  const [loadDate, setLoadDate] = React.useState(todayIso)
  const [loadType, setLoadType] = React.useState<LoadType>("slurry_haulage")
  const [loadFactoryId, setLoadFactoryId] = React.useState("")
  const [loadProjectId, setLoadProjectId] = React.useState("")
  const [loadVehicleId, setLoadVehicleId] = React.useState("")
  const [loadDriverId, setLoadDriverId] = React.useState("")
  const [loadCount, setLoadCount] = React.useState("1")
  const [loadRate, setLoadRate] = React.useState("150")
  const [loadBrickType, setLoadBrickType] = React.useState("")
  const [loadBrickQty, setLoadBrickQty] = React.useState("")
  const [loadMaterialName, setLoadMaterialName] = React.useState("")
  const [loadTons, setLoadTons] = React.useState("")
  const [loadBags, setLoadBags] = React.useState("")

  // Delete confirmation
  const [deletingItem, setDeletingItem] = React.useState<{
    kind: "factory" | "driver" | "vehicle" | "load"
    id: string
    label: string
  } | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [tRes, cRes, sRes] = await Promise.all([
          fetch("/api/transport"),
          fetch("/api/construction"),
          fetch("/api/settings/brick-costs"),
        ])
        const tData = (await tRes.json()) as {
          factories?: FactoryRow[]
          drivers?: DriverRow[]
          vehicles?: VehicleRow[]
          loads?: LoadRow[]
          error?: string
        }
        const cData = (await cRes.json()) as {
          projects?: Array<{ id: string; name: string }>
        }
        const sData = (await sRes.json()) as {
          transportRates?: TransportDriverRateRecord[]
        }

        if (cancelled) return
        if (!tRes.ok) {
          setError(tData.error ?? "Failed to load transport data.")
          return
        }

        setFactories(tData.factories ?? [])
        setDrivers(tData.drivers ?? [])
        setVehicles(tData.vehicles ?? [])
        setLoads(tData.loads ?? [])
        setProjects(cData.projects ?? [])
        setDriverRates(sData.transportRates ?? [])
      } catch {
        if (!cancelled) setError("Network error while loading transport data.")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const factoryMap = React.useMemo(
    () => new Map(factories.map((f) => [f.id, f])),
    [factories]
  )
  const driverMap = React.useMemo(
    () => new Map(drivers.map((d) => [d.id, d])),
    [drivers]
  )
  const vehicleMap = React.useMemo(
    () => new Map(vehicles.map((v) => [v.id, v])),
    [vehicles]
  )
  const projectMap = React.useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  )

  const factorySelectItems = React.useMemo(
    () => factories.map((f) => ({ value: f.id, label: f.name })),
    [factories]
  )
  const filterFactoryItems = React.useMemo(
    () => [
      { value: "all", label: "All Factories & Loads" },
      ...factorySelectItems,
    ],
    [factorySelectItems]
  )
  const driverSelectItems = React.useMemo(
    () => drivers.map((d) => ({ value: d.id, label: d.name })),
    [drivers]
  )
  const vehicleSelectItems = React.useMemo(
    () =>
      vehicles.map((v) => ({
        value: v.id,
        label: `${v.registrationNo} (${v.vehicleType})`,
      })),
    [vehicles]
  )
  const projectSelectItems = React.useMemo(
    () => projects.map((p) => ({ value: p.id, label: p.name })),
    [projects]
  )

  function handleVehicleChange(vehicleId: string | null) {
    if (!vehicleId) return
    setLoadVehicleId(vehicleId)
    const v = vehicleMap.get(vehicleId)
    if (!v) return
    if (v.assignedDriverId) setLoadDriverId(v.assignedDriverId)
    const matchingRate = driverRates.find(
      (r) => r.vehicleType.toLowerCase() === v.vehicleType.toLowerCase()
    )
    if (matchingRate) {
      setLoadRate(String(matchingRate.costPerLoad))
    }
  }

  function openAddDialog() {
    setFormError(null)
    setEditingId(null)
    setEntityName("")
    setEntityPhone("")
    setEntityExtra("")
    setEntityDriverId("")
    setLoadDate(todayIso())
    setLoadCount("1")
    setIsAddOpen(true)
  }

  function openEditFactory(row: FactoryRow) {
    setActiveTab("factories")
    setFormError(null)
    setEditingId(row.id)
    setEntityName(row.name)
    setEntityPhone(row.phone ?? "")
    setEntityExtra(row.contactName ?? "")
    setIsAddOpen(true)
  }

  function openEditDriver(row: DriverRow) {
    setActiveTab("drivers")
    setFormError(null)
    setEditingId(row.id)
    setEntityName(row.name)
    setEntityPhone(row.phone ?? "")
    setEntityExtra(row.licenseNo ?? "")
    setIsAddOpen(true)
  }

  function openEditVehicle(row: VehicleRow) {
    setActiveTab("vehicles")
    setFormError(null)
    setEditingId(row.id)
    setEntityName(row.registrationNo)
    setEntityExtra(row.vehicleType)
    setEntityDriverId(row.assignedDriverId ?? "")
    setIsAddOpen(true)
  }

  function openEditLoad(row: LoadRow) {
    setActiveTab("loads")
    setFormError(null)
    setEditingId(row.id)
    setLoadDate(row.loadDate)
    setLoadType(row.loadType)
    setLoadFactoryId(row.graniteFactoryId ?? "")
    setLoadProjectId(row.projectId ?? "")
    setLoadVehicleId(row.vehicleId ?? "")
    setLoadDriverId(row.driverId ?? "")
    setLoadCount(String(row.loadCount))
    setLoadRate(String(row.driverRatePerLoad))
    setLoadBrickType(row.brickType ?? "")
    setLoadBrickQty(row.brickQuantity ? String(row.brickQuantity) : "")
    setLoadMaterialName(row.materialName ?? "")
    setLoadTons(row.quantityTons ? String(row.quantityTons) : "")
    setLoadBags(row.quantityBags ? String(row.quantityBags) : "")
    setIsAddOpen(true)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLockRef.current || isSubmitting) return
    setFormError(null)
    submitLockRef.current = true
    setIsSubmitting(true)

    try {
      const payload =
        activeTab === "factories"
          ? {
              kind: "factory",
              name: entityName.trim(),
              phone: entityPhone.trim() || null,
              contactName: entityExtra.trim() || null,
            }
          : activeTab === "drivers"
            ? {
                kind: "driver",
                name: entityName.trim(),
                phone: entityPhone.trim() || null,
                licenseNo: entityExtra.trim() || null,
              }
            : activeTab === "vehicles"
              ? {
                  kind: "vehicle",
                  registrationNo: entityName.trim(),
                  vehicleType: entityExtra.trim(),
                  assignedDriverId: entityDriverId || null,
                }
              : {
                  kind: "load",
                  loadDate,
                  loadType,
                  graniteFactoryId:
                    loadType === "slurry_haulage" ? loadFactoryId || null : null,
                  projectId:
                    loadType === "project_brick_delivery"
                      ? loadProjectId || null
                      : null,
                  driverId: loadDriverId || null,
                  vehicleId: loadVehicleId || null,
                  loadCount: Number(loadCount || 1),
                  driverRatePerLoad: Number(loadRate || 0),
                  brickType:
                    loadType === "project_brick_delivery"
                      ? loadBrickType.trim() || null
                      : null,
                  brickQuantity:
                    loadType === "project_brick_delivery" && loadBrickQty
                      ? Number(loadBrickQty)
                      : null,
                  materialName:
                    loadType === "raw_material"
                      ? loadMaterialName.trim() || null
                      : null,
                  quantityTons:
                    loadType === "raw_material" && loadTons
                      ? Number(loadTons)
                      : 0,
                  quantityBags:
                    loadType === "raw_material" && loadBags
                      ? Number(loadBags)
                      : 0,
                }

      const res = await fetch("/api/transport", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { ...payload, id: editingId } : payload),
      })
      const data = (await res.json()) as { item?: unknown; error?: string }
      if (!res.ok || !data.item) {
        setFormError(data.error ?? "Failed to save transport record.")
        return
      }

      if (editingId) {
        if (activeTab === "factories") {
          const updated = data.item as FactoryRow
          setFactories((prev) =>
            prev.map((r) => (r.id === updated.id ? updated : r))
          )
        } else if (activeTab === "drivers") {
          const updated = data.item as DriverRow
          setDrivers((prev) =>
            prev.map((r) => (r.id === updated.id ? updated : r))
          )
        } else if (activeTab === "vehicles") {
          const updated = data.item as VehicleRow
          setVehicles((prev) =>
            prev.map((r) => (r.id === updated.id ? updated : r))
          )
        } else {
          const updated = data.item as LoadRow
          setLoads((prev) =>
            prev.map((r) => (r.id === updated.id ? updated : r))
          )
        }
      } else if (activeTab === "factories") {
        setFactories((prev) => [...prev, data.item as FactoryRow])
      } else if (activeTab === "drivers") {
        setDrivers((prev) => [...prev, data.item as DriverRow])
      } else if (activeTab === "vehicles") {
        setVehicles((prev) => [...prev, data.item as VehicleRow])
      } else {
        setLoads((prev) => [data.item as LoadRow, ...prev])
      }
      setEditingId(null)
      setIsAddOpen(false)
    } catch {
      setFormError("Network error while saving transport record.")
    } finally {
      submitLockRef.current = false
      setIsSubmitting(false)
    }
  }

  async function handleSettle(loadId: string) {
    const res = await fetch("/api/transport", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: loadId, settlementStatus: "settled" }),
    })
    if (res.ok) {
      setLoads((prev) =>
        prev.map((l) =>
          l.id === loadId ? { ...l, settlementStatus: "settled" } : l
        )
      )
    }
  }

  async function confirmDelete() {
    if (!deletingItem) return
    setIsDeleting(true)
    try {
      const res = await fetch(
        `/api/transport?id=${encodeURIComponent(deletingItem.id)}&kind=${deletingItem.kind}`,
        { method: "DELETE" }
      )
      if (!res.ok) {
        setError("Failed to delete record.")
        return
      }
      if (deletingItem.kind === "factory") {
        setFactories((prev) => prev.filter((f) => f.id !== deletingItem.id))
      } else if (deletingItem.kind === "driver") {
        setDrivers((prev) => prev.filter((d) => d.id !== deletingItem.id))
      } else if (deletingItem.kind === "vehicle") {
        setVehicles((prev) => prev.filter((v) => v.id !== deletingItem.id))
      } else {
        setLoads((prev) => prev.filter((l) => l.id !== deletingItem.id))
      }
      setDeletingItem(null)
    } finally {
      setIsDeleting(false)
    }
  }

  async function handleBulkDelete(
    kind: "factory" | "driver" | "vehicle" | "load",
    rowsToDelete: Array<{ id: string }>
  ) {
    const ids = rowsToDelete.map((r) => r.id)
    const results = await Promise.all(
      ids.map((id) =>
        fetch(`/api/transport?id=${encodeURIComponent(id)}&kind=${kind}`, {
          method: "DELETE",
        })
      )
    )
    const deletedIds = new Set(ids.filter((_, idx) => results[idx]?.ok))
    if (deletedIds.size === 0) return

    if (kind === "factory") {
      setFactories((prev) => prev.filter((f) => !deletedIds.has(f.id)))
    } else if (kind === "driver") {
      setDrivers((prev) => prev.filter((d) => !deletedIds.has(d.id)))
    } else if (kind === "vehicle") {
      setVehicles((prev) => prev.filter((v) => !deletedIds.has(v.id)))
    } else {
      setLoads((prev) => prev.filter((l) => !deletedIds.has(l.id)))
    }
  }

  const visibleLoads =
    factoryFilter === "all"
      ? loads
      : loads.filter((l) => l.graniteFactoryId === factoryFilter)

  const pendingSettlement = visibleLoads
    .filter((l) => l.settlementStatus === "pending")
    .reduce((s, l) => s + l.driverTotalPayout, 0)

  const totalLoadCount = visibleLoads.reduce((s, l) => s + l.loadCount, 0)

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Transport Error</AlertTitle>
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
                <span>Total Loads</span>
                <TruckIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{totalLoadCount} Loads</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Slurry, project brick deliveries &amp; raw materials
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Pending Driver Payouts</span>
                <UserIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{formatMoney(pendingSettlement)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Load-count payout (rate configured in Settings)
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Fleet &amp; Partners</span>
                <Building2Icon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>
                {factories.length} Factories · {vehicles.length} Vehicles
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {drivers.length} active drivers
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs
        value={activeTab}
        className="flex flex-col gap-4"
        onValueChange={(v) => setActiveTab(v as TransportTab)}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="grid h-auto w-full grid-cols-4 sm:inline-flex sm:h-8 sm:w-fit">
            <TabsTrigger value="loads" className="min-w-0 px-2 py-1.5 sm:px-3">
              <span className="truncate">Loads</span>
            </TabsTrigger>
            <TabsTrigger value="factories" className="min-w-0 px-2 py-1.5 sm:px-3">
              <span className="truncate">Factories</span>
            </TabsTrigger>
            <TabsTrigger value="drivers" className="min-w-0 px-2 py-1.5 sm:px-3">
              <span className="truncate">Drivers</span>
            </TabsTrigger>
            <TabsTrigger value="vehicles" className="min-w-0 px-2 py-1.5 sm:px-3">
              <span className="truncate">Vehicles</span>
            </TabsTrigger>
          </TabsList>

          <Button type="button" onClick={openAddDialog}>
            <PlusIcon data-icon="inline-start" />
            {activeTab === "loads"
              ? "Log Load"
              : activeTab === "factories"
                ? "Add Factory"
                : activeTab === "drivers"
                  ? "Add Driver"
                  : "Add Vehicle"}
          </Button>
        </div>

        <TabsContent value="loads">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Transport Loads</CardTitle>
                <CardDescription>
                  Load-count driver payouts, granite slurry haulage, project
                  brick deliveries, and raw materials (tons &amp; bags).
                </CardDescription>
              </div>
              <div className="w-full sm:w-56">
                <Select
                  items={filterFactoryItems}
                  value={factoryFilter}
                  onValueChange={(v) => setFactoryFilter(v ?? "all")}
                >
                  <SelectTrigger aria-label="Filter by factory" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {filterFactoryItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={6} rows={4} />
              ) : visibleLoads.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <TruckIcon />
                    </EmptyMedia>
                    <EmptyTitle>No transport loads logged</EmptyTitle>
                    <EmptyDescription>
                      Click &ldquo;Log Load&rdquo; to record slurry haulage,
                      project brick deliveries, or raw material loads.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <DataTable
                  data={visibleLoads}
                  getRowId={(l) => l.id}
                  getDateValue={(l) => l.loadDate}
                  filterOptions={[
                    { value: "slurry_haulage", label: "Slurry Haulage" },
                    { value: "project_brick_delivery", label: "Brick Delivery" },
                    { value: "raw_material", label: "Raw Material" },
                  ]}
                  getFilterCategory={(l) => l.loadType}
                  columns={[
                    {
                      id: "date",
                      header: "Date & Type",
                      sortValue: (l) => l.loadDate,
                      filterValue: (l) => `${l.loadDate} ${l.loadType}`,
                      cell: (l) => (
                        <div>
                          <div className="whitespace-nowrap font-medium">
                            {l.loadDate}
                          </div>
                          <Badge variant="outline" className="mt-1">
                            {l.loadType === "slurry_haulage"
                              ? "Slurry"
                              : l.loadType === "project_brick_delivery"
                                ? "Bricks"
                                : "Raw Material"}
                          </Badge>
                        </div>
                      ),
                    },
                    {
                      id: "details",
                      header: "Details",
                      filterValue: (l) =>
                        `${factoryMap.get(l.graniteFactoryId ?? "")?.name ?? ""} ${
                          projectMap.get(l.projectId ?? "")?.name ?? ""
                        } ${l.brickType ?? ""} ${l.materialName ?? ""}`,
                      className: "text-xs",
                      cell: (l) => (
                        <>
                          {l.loadType === "slurry_haulage" && (
                            <span>
                              {factoryMap.get(l.graniteFactoryId ?? "")?.name ??
                                "Factory"}{" "}
                              · {l.loadCount} load(s)
                            </span>
                          )}
                          {l.loadType === "project_brick_delivery" && (
                            <span>
                              {projectMap.get(l.projectId ?? "")?.name ??
                                "Project"}{" "}
                              · {l.brickType ?? "Bricks"}{" "}
                              {l.brickQuantity
                                ? `(${l.brickQuantity.toLocaleString()} pcs)`
                                : ""}
                            </span>
                          )}
                          {l.loadType === "raw_material" && (
                            <span>
                              {l.materialName ?? "Material"} ·{" "}
                              {l.quantityTons ?? 0}t / {l.quantityBags ?? 0}{" "}
                              bags
                            </span>
                          )}
                        </>
                      ),
                    },
                    {
                      id: "driver",
                      header: "Driver & Vehicle",
                      sortValue: (l) =>
                        driverMap.get(l.driverId ?? "")?.name ?? "",
                      filterValue: (l) =>
                        `${driverMap.get(l.driverId ?? "")?.name ?? ""} ${
                          vehicleMap.get(l.vehicleId ?? "")?.registrationNo ?? ""
                        }`,
                      className: "text-xs",
                      cell: (l) => (
                        <div>
                          <div>
                            {driverMap.get(l.driverId ?? "")?.name ?? "—"}
                          </div>
                          <div className="text-muted-foreground">
                            {vehicleMap.get(l.vehicleId ?? "")?.registrationNo ??
                              "—"}
                          </div>
                        </div>
                      ),
                    },
                    {
                      id: "payout",
                      header: "Payout",
                      sortValue: (l) => l.driverTotalPayout,
                      className: "font-mono text-xs",
                      cell: (l) => (
                        <span>
                          {l.loadCount} × {formatMoney(l.driverRatePerLoad)} ={" "}
                          <strong>{formatMoney(l.driverTotalPayout)}</strong>
                        </span>
                      ),
                    },
                    {
                      id: "settlement",
                      header: "Settlement",
                      sortValue: (l) => l.settlementStatus,
                      cell: (l) => (
                        <Badge
                          variant={
                            l.settlementStatus === "settled"
                              ? "success"
                              : "warning"
                          }
                        >
                          {l.settlementStatus}
                        </Badge>
                      ),
                    },
                  ]}
                  getViewDetails={(l) => ({
                    title: `Transport Load (${l.loadDate})`,
                    fields: [
                      { label: "Date", value: l.loadDate },
                      { label: "Type", value: l.loadType },
                      {
                        label: "Driver",
                        value: driverMap.get(l.driverId ?? "")?.name ?? "—",
                      },
                      {
                        label: "Vehicle",
                        value:
                          vehicleMap.get(l.vehicleId ?? "")?.registrationNo ??
                          "—",
                      },
                      { label: "Load Count", value: String(l.loadCount) },
                      {
                        label: "Rate / Load",
                        value: formatMoney(l.driverRatePerLoad),
                      },
                      {
                        label: "Total Payout",
                        value: formatMoney(l.driverTotalPayout),
                      },
                      { label: "Settlement", value: l.settlementStatus },
                    ],
                  })}
                  extraActions={(l) =>
                    l.settlementStatus === "pending"
                      ? [
                          {
                            label: "Mark Settled",
                            icon: <CheckIcon />,
                            onClick: () => void handleSettle(l.id),
                          },
                        ]
                      : []
                  }
                  onEdit={(l) => openEditLoad(l)}
                  onDelete={(l) =>
                    setDeletingItem({
                      kind: "load",
                      id: l.id,
                      label: `${l.loadType} (${l.loadDate})`,
                    })
                  }
                  onBulkDelete={(rows) => handleBulkDelete("load", rows)}
                  exportFileName="atl-transport-loads"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="factories">
          <Card>
            <CardHeader>
              <CardTitle>Granite Factories</CardTitle>
              <CardDescription>
                B2B partners for granite slurry haulage.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {factories.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyTitle>No granite factories added</EmptyTitle>
                    <EmptyDescription>
                      Click &ldquo;Add Factory&rdquo; to register a granite factory.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <DataTable
                  data={factories}
                  getRowId={(f) => f.id}
                  columns={[
                    {
                      id: "name",
                      header: "Factory",
                      sortValue: (f) => f.name,
                      filterValue: (f) => f.name,
                      className: "font-medium",
                      cell: (f) => f.name,
                    },
                    {
                      id: "contact",
                      header: "Contact",
                      filterValue: (f) => `${f.contactName ?? ""} ${f.phone ?? ""}`,
                      className: "text-xs text-muted-foreground",
                      cell: (f) =>
                        `${f.contactName ?? "—"}${f.phone ? ` · ${f.phone}` : ""}`,
                    },
                    {
                      id: "status",
                      header: "Status",
                      sortValue: (f) => (f.isActive ? "Active" : "Inactive"),
                      cell: (f) => (
                        <Badge variant={f.isActive ? "success" : "secondary"}>
                          {f.isActive ? "Active" : "Inactive"}
                        </Badge>
                      ),
                    },
                  ]}
                  getViewDetails={(f) => ({
                    title: f.name,
                    fields: [
                      { label: "Factory", value: f.name },
                      { label: "Contact", value: f.contactName ?? "—" },
                      { label: "Phone", value: f.phone ?? "—" },
                      { label: "Status", value: f.isActive ? "Active" : "Inactive" },
                    ],
                  })}
                  onEdit={(f) => openEditFactory(f)}
                  onDelete={(f) =>
                    setDeletingItem({
                      kind: "factory",
                      id: f.id,
                      label: f.name,
                    })
                  }
                  onBulkDelete={(rows) => handleBulkDelete("factory", rows)}
                  exportFileName="atl-granite-factories"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="drivers">
          <Card>
            <CardHeader>
              <CardTitle>Drivers</CardTitle>
              <CardDescription>
                Fleet drivers eligible for load-count payouts.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {drivers.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyTitle>No drivers added</EmptyTitle>
                    <EmptyDescription>
                      Click &ldquo;Add Driver&rdquo; to register a driver.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <DataTable
                  data={drivers}
                  getRowId={(d) => d.id}
                  columns={[
                    {
                      id: "name",
                      header: "Name",
                      sortValue: (d) => d.name,
                      filterValue: (d) => d.name,
                      className: "font-medium",
                      cell: (d) => d.name,
                    },
                    {
                      id: "contact",
                      header: "Phone / License",
                      filterValue: (d) => `${d.phone ?? ""} ${d.licenseNo ?? ""}`,
                      className: "text-xs text-muted-foreground",
                      cell: (d) =>
                        `${d.phone ?? "—"}${d.licenseNo ? ` · ${d.licenseNo}` : ""}`,
                    },
                    {
                      id: "status",
                      header: "Status",
                      sortValue: (d) => (d.isActive ? "Active" : "Inactive"),
                      cell: (d) => (
                        <Badge variant={d.isActive ? "success" : "secondary"}>
                          {d.isActive ? "Active" : "Inactive"}
                        </Badge>
                      ),
                    },
                  ]}
                  getViewDetails={(d) => ({
                    title: d.name,
                    fields: [
                      { label: "Driver", value: d.name },
                      { label: "Phone", value: d.phone ?? "—" },
                      { label: "License", value: d.licenseNo ?? "—" },
                      { label: "Status", value: d.isActive ? "Active" : "Inactive" },
                    ],
                  })}
                  onEdit={(d) => openEditDriver(d)}
                  onDelete={(d) =>
                    setDeletingItem({
                      kind: "driver",
                      id: d.id,
                      label: d.name,
                    })
                  }
                  onBulkDelete={(rows) => handleBulkDelete("driver", rows)}
                  exportFileName="atl-drivers"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="vehicles">
          <Card>
            <CardHeader>
              <CardTitle>Vehicles</CardTitle>
              <CardDescription>
                Tractors, tippers, and JCBs mapped to Settings load rates.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {vehicles.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyTitle>No vehicles added</EmptyTitle>
                    <EmptyDescription>
                      Click &ldquo;Add Vehicle&rdquo; to register a vehicle.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <DataTable
                  data={vehicles}
                  getRowId={(v) => v.id}
                  columns={[
                    {
                      id: "reg",
                      header: "Reg. No",
                      sortValue: (v) => v.registrationNo,
                      filterValue: (v) => v.registrationNo,
                      className: "font-mono font-medium",
                      cell: (v) => v.registrationNo,
                    },
                    {
                      id: "type",
                      header: "Type",
                      sortValue: (v) => v.vehicleType,
                      filterValue: (v) => v.vehicleType,
                      cell: (v) => <Badge variant="info">{v.vehicleType}</Badge>,
                    },
                    {
                      id: "driver",
                      header: "Assigned Driver",
                      sortValue: (v) =>
                        driverMap.get(v.assignedDriverId ?? "")?.name ?? "",
                      filterValue: (v) =>
                        driverMap.get(v.assignedDriverId ?? "")?.name ?? "",
                      className: "text-xs text-muted-foreground",
                      cell: (v) =>
                        driverMap.get(v.assignedDriverId ?? "")?.name ?? "—",
                    },
                  ]}
                  getViewDetails={(v) => ({
                    title: v.registrationNo,
                    fields: [
                      { label: "Registration No", value: v.registrationNo },
                      { label: "Vehicle Type", value: v.vehicleType },
                      {
                        label: "Assigned Driver",
                        value:
                          driverMap.get(v.assignedDriverId ?? "")?.name ?? "—",
                      },
                    ],
                  })}
                  onEdit={(v) => openEditVehicle(v)}
                  onDelete={(v) =>
                    setDeletingItem({
                      kind: "vehicle",
                      id: v.id,
                      label: v.registrationNo,
                    })
                  }
                  onBulkDelete={(rows) => handleBulkDelete("vehicle", rows)}
                  exportFileName="atl-vehicles"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dynamic Add Dialog */}
      <Dialog
        open={isAddOpen}
        onOpenChange={(open) => !isSubmitting && setIsAddOpen(open)}
      >
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingId
                ? activeTab === "loads"
                  ? "Edit Transport Load"
                  : activeTab === "factories"
                    ? "Edit Granite Factory"
                    : activeTab === "drivers"
                      ? "Edit Driver"
                      : "Edit Vehicle"
                : activeTab === "loads"
                  ? "Log Transport Load"
                  : activeTab === "factories"
                    ? "Add Granite Factory"
                    : activeTab === "drivers"
                      ? "Add Driver"
                      : "Add Vehicle"}
            </DialogTitle>
            <DialogDescription>
              {activeTab === "loads"
                ? "Driver pay is calculated by load count using Settings rates."
                : "Enter details below."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {activeTab !== "loads" ? (
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="tr-name">
                    {activeTab === "vehicles" ? "Registration No" : "Name"}
                  </FieldLabel>
                  <Input
                    id="tr-name"
                    value={entityName}
                    onChange={(e) => setEntityName(e.target.value)}
                    placeholder={
                      activeTab === "vehicles" ? "TN 39 AB 1234" : "Name"
                    }
                    required
                  />
                </Field>
                {activeTab !== "vehicles" && (
                  <Field>
                    <FieldLabel htmlFor="tr-phone">Phone</FieldLabel>
                    <Input
                      id="tr-phone"
                      value={entityPhone}
                      onChange={(e) => setEntityPhone(e.target.value)}
                    />
                  </Field>
                )}
                <Field>
                  <FieldLabel htmlFor="tr-extra">
                    {activeTab === "factories"
                      ? "Contact Person"
                      : activeTab === "drivers"
                        ? "License No"
                        : "Vehicle Type (e.g. Tractor, Tipper)"}
                  </FieldLabel>
                  <Input
                    id="tr-extra"
                    value={entityExtra}
                    onChange={(e) => setEntityExtra(e.target.value)}
                    required={activeTab === "vehicles"}
                  />
                </Field>
                {activeTab === "vehicles" && driverSelectItems.length > 0 && (
                  <Field>
                    <FieldLabel htmlFor="tr-drv">
                      Assigned Driver (optional)
                    </FieldLabel>
                    <Select
                      items={driverSelectItems}
                      value={entityDriverId || null}
                      onValueChange={(v) => setEntityDriverId(v ?? "")}
                    >
                      <SelectTrigger id="tr-drv" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {driverSelectItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              </FieldGroup>
            ) : (
              <FieldGroup>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="tl-date">Date</FieldLabel>
                    <Input
                      id="tl-date"
                      type="date"
                      value={loadDate}
                      onChange={(e) => setLoadDate(e.target.value)}
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="tl-type">Load Type</FieldLabel>
                    <Select
                      items={LOAD_TYPE_ITEMS}
                      value={loadType}
                      onValueChange={(v) => {
                        if (v) setLoadType(v as LoadType)
                      }}
                    >
                      <SelectTrigger id="tl-type" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {LOAD_TYPE_ITEMS.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                {loadType === "slurry_haulage" && factorySelectItems.length > 0 && (
                  <Field>
                    <FieldLabel htmlFor="tl-factory">Granite Factory</FieldLabel>
                    <Select
                      items={factorySelectItems}
                      value={loadFactoryId || null}
                      onValueChange={(v) => setLoadFactoryId(v ?? "")}
                    >
                      <SelectTrigger id="tl-factory" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {factorySelectItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                )}

                {loadType === "project_brick_delivery" && (
                  <>
                    {projectSelectItems.length > 0 && (
                      <Field>
                        <FieldLabel htmlFor="tl-proj">
                          Construction Project
                        </FieldLabel>
                        <Select
                          items={projectSelectItems}
                          value={loadProjectId || null}
                          onValueChange={(v) => setLoadProjectId(v ?? "")}
                        >
                          <SelectTrigger id="tl-proj" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {projectSelectItems.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                  {item.label}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>
                    )}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="tl-btype">Brick Type</FieldLabel>
                        <Input
                          id="tl-btype"
                          value={loadBrickType}
                          onChange={(e) => setLoadBrickType(e.target.value)}
                          placeholder="e.g. Red Clay"
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="tl-bqty">Brick Qty</FieldLabel>
                        <Input
                          id="tl-bqty"
                          type="number"
                          min="1"
                          value={loadBrickQty}
                          onChange={(e) => setLoadBrickQty(e.target.value)}
                        />
                      </Field>
                    </div>
                  </>
                )}

                {loadType === "raw_material" && (
                  <>
                    <Field>
                      <FieldLabel htmlFor="tl-mat">Material</FieldLabel>
                      <Input
                        id="tl-mat"
                        value={loadMaterialName}
                        onChange={(e) => setLoadMaterialName(e.target.value)}
                        placeholder="e.g. M-sand, P-sand, 6mm stones, Cement"
                      />
                    </Field>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="tl-tons">Tons</FieldLabel>
                        <Input
                          id="tl-tons"
                          type="number"
                          min="0"
                          step="0.1"
                          value={loadTons}
                          onChange={(e) => setLoadTons(e.target.value)}
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="tl-bags">Bags</FieldLabel>
                        <Input
                          id="tl-bags"
                          type="number"
                          min="0"
                          value={loadBags}
                          onChange={(e) => setLoadBags(e.target.value)}
                        />
                      </Field>
                    </div>
                  </>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {vehicleSelectItems.length > 0 && (
                    <Field>
                      <FieldLabel htmlFor="tl-veh">Vehicle</FieldLabel>
                      <Select
                        items={vehicleSelectItems}
                        value={loadVehicleId || null}
                        onValueChange={handleVehicleChange}
                      >
                        <SelectTrigger id="tl-veh" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {vehicleSelectItems.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>
                  )}

                  {driverSelectItems.length > 0 && (
                    <Field>
                      <FieldLabel htmlFor="tl-drv">Driver</FieldLabel>
                      <Select
                        items={driverSelectItems}
                        value={loadDriverId || null}
                        onValueChange={(v) => setLoadDriverId(v ?? "")}
                      >
                        <SelectTrigger id="tl-drv" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {driverSelectItems.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="tl-count">Load Count</FieldLabel>
                    <Input
                      id="tl-count"
                      type="number"
                      min="1"
                      value={loadCount}
                      onChange={(e) => setLoadCount(e.target.value)}
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="tl-rate">Driver Rate / Load</FieldLabel>
                    <Input
                      id="tl-rate"
                      type="number"
                      min="0"
                      step="0.01"
                      value={loadRate}
                      onChange={(e) => setLoadRate(e.target.value)}
                      required
                    />
                  </Field>
                </div>
              </FieldGroup>
            )}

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
                {isSubmitting ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deletingItem)}
        onOpenChange={(open) => !open && setDeletingItem(null)}
        title={`Delete ${deletingItem?.label ?? "item"}?`}
        description="This transport record will be permanently removed. This action cannot be undone."
        isDeleting={isDeleting}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
