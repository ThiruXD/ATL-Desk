"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  CalendarClockIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  FactoryIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TruckIcon,
  UsersIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import { FlippableAvatar } from "@/components/ui/flippable-avatar"
import { ManagerAccountsPanel } from "@/components/manufacturing/manager-accounts-panel"
import { useSession } from "@/lib/auth-client"
import { hasPermission } from "@/lib/rbac"
import { formatDisplayDate } from "@/lib/utils"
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
import { Label } from "@/components/ui/label"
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
  BrickCostRecord,
  LabourDayWageRecord,
} from "@/lib/settings/brick-costs"

type ManufacturingKind = "token" | "delivery" | "labour_work"
type ManufacturingTab = ManufacturingKind | "manager_accounts"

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
  deliveryWork: string | null
  quantity: number
  ratePerBrick: number
  totalAmount: number
  driver: string | null
  vehicle: string | null
  labours: string | null
  notes: string | null
}

interface LabourWorkRow {
  id: string
  workDate: string
  workerName: string
  project: string | null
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
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

const ROLE_BADGE_VARIANTS = [
  "info",
  "success",
  "warning",
  "secondary",
] as const

function getInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "LB"
  )
}

function getRoleBadgeVariant(role: string) {
  let hash = 0
  for (let i = 0; i < role.length; i += 1) {
    hash = (hash * 31 + role.charCodeAt(i)) >>> 0
  }
  return ROLE_BADGE_VARIANTS[hash % ROLE_BADGE_VARIANTS.length]
}

export function ManufacturingManager({
  readOnly = false,
}: {
  readOnly?: boolean
} = {}) {
  const { data: session } = useSession()
  const sessionRole = (session?.user as { role?: string } | undefined)?.role
  const canWrite =
    !readOnly && (!sessionRole || hasPermission(sessionRole, "manufacturing:write"))
  const canThermalPrint =
    !readOnly &&
    (sessionRole === "admin" || sessionRole === "manufacture_admin")

  const showManagerAccountsTab = !readOnly && sessionRole !== "labour_manager"

  const [activeTab, setActiveTab] =
    React.useState<ManufacturingTab>("token")
  const [tokens, setTokens] = React.useState<TokenRow[]>([])
  const [deliveries, setDeliveries] = React.useState<DeliveryRow[]>([])
  const [labourWorks, setLabourWorks] = React.useState<LabourWorkRow[]>([])
  const [filteredTokens, setFilteredTokens] = React.useState<
    readonly TokenRow[] | null
  >(null)
  const [filteredDeliveries, setFilteredDeliveries] = React.useState<
    readonly DeliveryRow[] | null
  >(null)
  const [filteredLabourWorks, setFilteredLabourWorks] = React.useState<
    readonly LabourWorkRow[] | null
  >(null)
  const [selectedTokens, setSelectedTokens] = React.useState<
    readonly TokenRow[]
  >([])
  const [selectedDeliveries, setSelectedDeliveries] = React.useState<
    readonly DeliveryRow[]
  >([])
  const [selectedLabourWorks, setSelectedLabourWorks] = React.useState<
    readonly LabourWorkRow[]
  >([])
  const [mfgRates, setMfgRates] = React.useState<BrickCostRecord[]>([])
  const [deliveryRates, setDeliveryRates] = React.useState<BrickCostRecord[]>(
    []
  )
  const [wageRates, setWageRates] = React.useState<LabourDayWageRecord[]>([])
  const [labourProfiles, setLabourProfiles] = React.useState<
    Array<{
      value: string
      label: string
      email?: string
      image?: string | null
      dicebearUrl?: string | null
    }>
  >([])
  const [projectOptions, setProjectOptions] = React.useState<
    Array<{
      value: string
      label: string
      brickRequirements: Array<{ brickType: string }>
    }>
  >([])
  const [driverOptions, setDriverOptions] = React.useState<
    Array<{ id: string; value: string; label: string }>
  >([])
  const [vehicleOptions, setVehicleOptions] = React.useState<
    Array<{ value: string; label: string; assignedDriverId: string | null }>
  >([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [showStats, setShowStats] = React.useState(false)
  const [unwrapBreakdown, setUnwrapBreakdown] = React.useState<
    Record<string, boolean>
  >({})
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const submitLockRef = React.useRef(false)
  const [error, setError] = React.useState<string | null>(null)

  // Add / Edit Dialog state
  const [isAddOpen, setIsAddOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [dateInput, setDateInput] = React.useState(todayIso)
  const [shiftInput, setShiftInput] = React.useState("Day")
  const [destinationInput, setDestinationInput] = React.useState("")
  const [driverInput, setDriverInput] = React.useState("")
  const [vehicleInput, setVehicleInput] = React.useState("")
  const [typeInput, setTypeInput] = React.useState("")
  const [deliveryWorkInput, setDeliveryWorkInput] = React.useState("")
  const [qtyOrDaysInput, setQtyOrDaysInput] = React.useState("")
  const [rateInput, setRateInput] = React.useState("")
  const [cementBagsInput, setCementBagsInput] = React.useState("0")
  const [tokenLabours, setTokenLabours] = React.useState<string[]>([])
  const [isLabourPickerOpen, setIsLabourPickerOpen] = React.useState(false)
  const [labourSearch, setLabourSearch] = React.useState("")
  const [labourPage, setLabourPage] = React.useState(1)
  const [isProjectPickerOpen, setIsProjectPickerOpen] = React.useState(false)
  const [projectSearch, setProjectSearch] = React.useState("")
  const [projectPage, setProjectPage] = React.useState(1)
  const [isRateUnlocked, setIsRateUnlocked] = React.useState(false)
  const [isRateConfirmOpen, setIsRateConfirmOpen] = React.useState(false)
  const [duplicateTarget, setDuplicateTarget] =
    React.useState<DeliveryRow | null>(null)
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
        const [mfgRes, settingsRes, profilesRes, constructionRes, transportRes] =
          await Promise.all([
            fetch("/api/manufacturing?limit=10"),
            fetch("/api/settings/brick-costs"),
            fetch("/api/profiles?role=labour&compact=1&limit=100"),
            fetch("/api/construction?compact=1&status=active&limit=100"),
            fetch("/api/transport?compact=1&limit=100"),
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
          profiles?: Array<{
            id: string
            name: string
            email?: string
            image?: string | null
            dicebearUrl?: string | null
          }>
        }
        const constructionData = (await constructionRes.json()) as {
          projects?: Array<{
            id: string
            name: string
            status?: string
            brickRequirements?: Array<{ brickType: string }>
          }>
        }
        const transportData = (await transportRes.json()) as {
          drivers?: Array<{ id: string; name: string }>
          vehicles?: Array<{
            id: string
            registrationNo: string
            vehicleType: string
            assignedDriverId: string | null
          }>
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
            email: p.email,
            image: p.image,
            dicebearUrl: p.dicebearUrl,
          }))
        )
        setProjectOptions(
          (constructionData.projects ?? [])
            .filter((p) => !p.status || p.status === "active")
            .map((p) => ({
              value: p.name,
              label: p.name,
              brickRequirements: p.brickRequirements ?? [],
            }))
        )
        setDriverOptions(
          (transportData.drivers ?? []).map((d) => ({
            id: d.id,
            value: d.name,
            label: d.name,
          }))
        )
        setVehicleOptions(
          (transportData.vehicles ?? []).map((v) => ({
            value: `${v.registrationNo} (${v.vehicleType})`,
            label: `${v.registrationNo} (${v.vehicleType})`,
            assignedDriverId: v.assignedDriverId,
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

  async function handleTabPageSizeChange(
    kind: ManufacturingKind,
    nextSize: number
  ) {
    try {
      const res = await fetch(
        `/api/manufacturing?kind=${kind}&limit=${nextSize}`
      )
      if (!res.ok) return
      const data = (await res.json()) as {
        tokens?: TokenRow[]
        deliveries?: DeliveryRow[]
        labourWorks?: LabourWorkRow[]
      }
      if (kind === "token" && data.tokens) setTokens(data.tokens)
      if (kind === "delivery" && data.deliveries) setDeliveries(data.deliveries)
      if (kind === "labour_work" && data.labourWorks)
        setLabourWorks(data.labourWorks)
    } catch {
      // keep existing rows on transient network error
    }
  }

  const activeSelectItems = React.useMemo(() => {
    if (activeTab === "token") {
      return mfgRates.map((r) => ({ value: r.brickType, label: r.brickType }))
    }
    if (activeTab === "delivery") {
      const selectedProj = projectOptions.find(
        (p) => p.value === destinationInput
      )
      if (selectedProj && selectedProj.brickRequirements.length > 0) {
        return selectedProj.brickRequirements.map((r) => ({
          value: r.brickType,
          label: r.brickType,
        }))
      }
      return mfgRates.map((r) => ({ value: r.brickType, label: r.brickType }))
    }
    return wageRates.map((r) => ({
      value: r.labourRole,
      label: r.labourRole,
    }))
  }, [activeTab, mfgRates, wageRates, projectOptions, destinationInput])

  const deliveryWorkOptions = React.useMemo(() => {
    if (activeTab !== "delivery" || !typeInput) return []
    return deliveryRates
      .filter((r) => r.brickType === typeInput)
      .map((r) => ({
        value: r.workType ?? "Ground Floor",
        label: `${r.workType ?? "Ground Floor"} (₹${r.costPerBrick}/brick)`,
        costPerBrick: r.costPerBrick,
      }))
  }, [activeTab, typeInput, deliveryRates])

  function handleTypeSelect(val: string | null) {
    if (!val) return
    setTypeInput(val)
    if (activeTab === "token") {
      const found = mfgRates.find((r) => r.brickType === val)
      if (found) setRateInput(String(found.costPerBrick))
    } else if (activeTab === "delivery") {
      const matching = deliveryRates.filter((r) => r.brickType === val)
      if (matching.length > 0) {
        setDeliveryWorkInput(matching[0].workType ?? "Ground Floor")
        setRateInput(String(matching[0].costPerBrick))
      } else {
        setDeliveryWorkInput("")
        setRateInput("")
      }
    } else {
      const found = wageRates.find((r) => r.labourRole === val)
      if (found) setRateInput(String(found.costPerDay))
    }
  }

  function openAddDialog() {
    setFormError(null)
    setEditingId(null)
    setDateInput(todayIso())
    setShiftInput("Day")
    setDestinationInput("")
    setDriverInput("")
    setVehicleInput("")
    setTypeInput("")
    setDeliveryWorkInput("")
    setQtyOrDaysInput(activeTab === "labour_work" ? "1" : "")
    setRateInput("")
    setCementBagsInput("")
    setTokenLabours([])
    setIsRateUnlocked(false)
    setNotesInput("")
    setIsAddOpen(true)
  }

  function openEditToken(row: TokenRow) {
    setActiveTab("token")
    setFormError(null)
    setEditingId(row.id)
    setDateInput(row.workDate)
    setShiftInput(row.shift)
    setTypeInput(row.brickType)
    setQtyOrDaysInput(String(row.quantity))
    setRateInput(String(row.ratePerBrick))
    setCementBagsInput(String(row.cementBagsUsed))
    setTokenLabours(
      row.labours ? row.labours.split(",").map((s) => s.trim()).filter(Boolean) : []
    )
    setIsRateUnlocked(false)
    setNotesInput(row.notes ?? "")
    setIsAddOpen(true)
  }

  function openEditDelivery(row: DeliveryRow) {
    setActiveTab("delivery")
    setFormError(null)
    setEditingId(row.id)
    setDateInput(row.deliveryDate)
    setDestinationInput(row.destination)
    setDriverInput(row.driver ? row.driver : "__none__")
    setVehicleInput(row.vehicle ? row.vehicle : "__none__")
    setTypeInput(row.brickType)
    setDeliveryWorkInput(row.deliveryWork ?? "")
    setQtyOrDaysInput(String(row.quantity))
    setRateInput(String(row.ratePerBrick))
    setTokenLabours(
      row.labours ? row.labours.split(",").map((s) => s.trim()).filter(Boolean) : []
    )
    setIsRateUnlocked(false)
    setNotesInput(row.notes ?? "")
    setIsAddOpen(true)
  }

  function openDuplicateDelivery(row: DeliveryRow) {
    setActiveTab("delivery")
    setFormError(null)
    setEditingId(null)
    setDateInput(todayIso())
    setDestinationInput(row.destination)
    setDriverInput(row.driver ? row.driver : "__none__")
    setVehicleInput(row.vehicle ? row.vehicle : "__none__")
    setTypeInput(row.brickType)
    setDeliveryWorkInput(row.deliveryWork ?? "")
    setQtyOrDaysInput(String(row.quantity))
    setRateInput(String(row.ratePerBrick))
    setTokenLabours(
      row.labours ? row.labours.split(",").map((s) => s.trim()).filter(Boolean) : []
    )
    setIsRateUnlocked(false)
    setNotesInput(row.notes ?? "")
    setIsAddOpen(true)
  }

  function openEditLabourWork(row: LabourWorkRow) {
    setActiveTab("labour_work")
    setFormError(null)
    setEditingId(row.id)
    setDateInput(row.workDate)
    setDestinationInput(row.project ?? "")
    setTypeInput(row.labourRole)
    setQtyOrDaysInput("1")
    setRateInput(String(row.ratePerDay))
    setTokenLabours(
      row.workerName
        ? row.workerName
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
        : []
    )
    setIsRateUnlocked(false)
    setNotesInput(row.notes ?? "")
    setIsAddOpen(true)
  }

  function toggleTokenLabour(labourName: string, checked: boolean) {
    setTokenLabours((prev) =>
      checked
        ? prev.includes(labourName)
          ? prev
          : [...prev, labourName]
        : prev.filter((n) => n !== labourName)
    )
  }

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLockRef.current || isSubmitting) return
    setFormError(null)

    const qty = activeTab === "labour_work" ? 1 : Number(qtyOrDaysInput)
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
            deliveryWork: deliveryWorkInput.trim() || null,
            quantity: qty,
            ratePerBrick: rate,
            driver:
              driverInput === "__none__" ? null : driverInput.trim() || null,
            vehicle:
              vehicleInput === "__none__"
                ? null
                : vehicleInput.trim() || null,
            labours: tokenLabours,
            notes: notesInput.trim() || null,
          }
          : {
            kind: "labour_work",
            workDate: dateInput,
            workerNames: tokenLabours,
            project: destinationInput.trim() || null,
            labourRole: typeInput.trim(),
            daysWorked: 1,
            ratePerDay: rate,
            notes: notesInput.trim() || null,
          }

    if (activeTab === "token") {
      if (!shiftInput) {
        setFormError("Shift is required.")
        return
      }
      if (
        cementBagsInput.trim() === "" ||
        !Number.isFinite(Number(cementBagsInput)) ||
        Number(cementBagsInput) < 0
      ) {
        setFormError("Cement bags used is required (0 or more).")
        return
      }
      if (tokenLabours.length === 0) {
        setFormError("Please select at least one labour.")
        return
      }
    }
    if (activeTab === "delivery") {
      if (!destinationInput.trim()) {
        setFormError("Destination project is required.")
        return
      }
      if (!vehicleInput.trim()) {
        setFormError("Vehicle is required.")
        return
      }
      if (!driverInput.trim()) {
        setFormError("Driver is required.")
        return
      }
      if (!deliveryWorkInput.trim()) {
        setFormError("Unload / Work Type is required.")
        return
      }
      if (tokenLabours.length === 0) {
        setFormError("Please select at least one labour.")
        return
      }
    }
    if (activeTab === "labour_work") {
      if (!destinationInput.trim()) {
        setFormError("Project is required.")
        return
      }
      if (tokenLabours.length === 0) {
        setFormError("Please select at least one labour.")
        return
      }
    }

    submitLockRef.current = true
    setIsSubmitting(true)
    try {
      const res = await fetch("/api/manufacturing", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { ...payload, id: editingId } : payload),
      })
      const data = (await res.json()) as {
        item?: TokenRow | DeliveryRow | LabourWorkRow
        items?: LabourWorkRow[]
        error?: string
      }
      if (!res.ok || !data.item) {
        setFormError(data.error ?? "Failed to save record.")
        return
      }

      if (editingId) {
        if (activeTab === "token") {
          const updated = data.item as TokenRow
          setTokens((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
        } else if (activeTab === "delivery") {
          const updated = data.item as DeliveryRow
          setDeliveries((prev) =>
            prev.map((r) => (r.id === updated.id ? updated : r))
          )
        } else {
          const updated = data.item as LabourWorkRow
          setLabourWorks((prev) =>
            prev.map((r) => (r.id === updated.id ? updated : r))
          )
        }
      } else if (activeTab === "token") {
        setTokens((prev) => [data.item as TokenRow, ...prev])
      } else if (activeTab === "delivery") {
        setDeliveries((prev) => [data.item as DeliveryRow, ...prev])
      } else {
        const added = data.items ?? [data.item as LabourWorkRow]
        setLabourWorks((prev) => [...added, ...prev])
      }
      setEditingId(null)
      setIsAddOpen(false)
    } catch {
      setFormError("Network error while saving record.")
    } finally {
      submitLockRef.current = false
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

  async function handleBulkDelete(
    kind: ManufacturingKind,
    rowsToDelete: Array<{ id: string }>
  ) {
    const ids = rowsToDelete.map((r) => r.id)
    const results = await Promise.all(
      ids.map((id) =>
        fetch(
          `/api/manufacturing?id=${encodeURIComponent(id)}&kind=${kind}`,
          { method: "DELETE" }
        )
      )
    )
    const deletedIds = new Set(ids.filter((_, idx) => results[idx]?.ok))
    if (deletedIds.size === 0) return

    if (kind === "token") {
      setTokens((prev) => prev.filter((r) => !deletedIds.has(r.id)))
    } else if (kind === "delivery") {
      setDeliveries((prev) => prev.filter((r) => !deletedIds.has(r.id)))
    } else {
      setLabourWorks((prev) => prev.filter((r) => !deletedIds.has(r.id)))
    }
  }

  const LABOURS_PER_PAGE = 5
  const filteredLabours = React.useMemo(() => {
    const q = labourSearch.trim().toLowerCase()
    if (!q) return labourProfiles
    return labourProfiles.filter((item) => item.label.toLowerCase().includes(q))
  }, [labourProfiles, labourSearch])

  const totalLabourPages = Math.max(
    1,
    Math.ceil(filteredLabours.length / LABOURS_PER_PAGE)
  )
  const safeLabourPage = Math.min(labourPage, totalLabourPages)
  const paginatedLabours = filteredLabours.slice(
    (safeLabourPage - 1) * LABOURS_PER_PAGE,
    safeLabourPage * LABOURS_PER_PAGE
  )

  const PROJECTS_PER_PAGE = 5
  const filteredProjects = React.useMemo(() => {
    const q = projectSearch.trim().toLowerCase()
    if (!q) return projectOptions
    return projectOptions.filter((item) =>
      item.label.toLowerCase().includes(q)
    )
  }, [projectOptions, projectSearch])

  const totalProjectPages = Math.max(
    1,
    Math.ceil(filteredProjects.length / PROJECTS_PER_PAGE)
  )
  const safeProjectPage = Math.min(projectPage, totalProjectPages)
  const paginatedProjects = filteredProjects.slice(
    (safeProjectPage - 1) * PROJECTS_PER_PAGE,
    safeProjectPage * PROJECTS_PER_PAGE
  )

  function computeTokenStats(rows: readonly TokenRow[]) {
    const byType = new Map<
      string,
      { qty: number; cement: number; pay: number }
    >()
    let totalBricks = 0
    let totalCement = 0
    let totalPay = 0
    for (const t of rows) {
      const bags = t.cementBagsUsed ?? 0
      totalBricks += t.quantity
      totalCement += bags
      totalPay += t.totalAmount
      const prev = byType.get(t.brickType) ?? { qty: 0, cement: 0, pay: 0 }
      byType.set(t.brickType, {
        qty: prev.qty + t.quantity,
        cement: prev.cement + bags,
        pay: Math.round((prev.pay + t.totalAmount) * 100) / 100,
      })
    }
    return {
      totalBricks,
      totalCement,
      totalPay: Math.round(totalPay * 100) / 100,
      byType: Array.from(byType.entries()),
    }
  }

  function computeDeliveryStats(rows: readonly DeliveryRow[]) {
    const byType = new Map<string, { qty: number; pay: number }>()
    const byDriver = new Map<string, number>()
    let totalBricks = 0
    let totalPay = 0
    let totalLoads = 0
    for (const d of rows) {
      totalBricks += d.quantity
      totalPay += d.totalAmount
      const prevType = byType.get(d.brickType) ?? { qty: 0, pay: 0 }
      byType.set(d.brickType, {
        qty: prevType.qty + d.quantity,
        pay: Math.round((prevType.pay + d.totalAmount) * 100) / 100,
      })
      const driverLabel =
        d.driver && d.driver.trim() && d.driver.trim().toLowerCase() !== "none"
          ? d.driver.trim()
          : "None"
      totalLoads += 1
      byDriver.set(driverLabel, (byDriver.get(driverLabel) ?? 0) + 1)
    }
    return {
      totalBricks,
      totalPay: Math.round(totalPay * 100) / 100,
      totalLoads,
      byType: Array.from(byType.entries()),
      byDriver: Array.from(byDriver.entries()),
    }
  }

  function computeLabourWorkStats(rows: readonly LabourWorkRow[]) {
    const byRole = new Map<string, { shifts: number; pay: number }>()
    let totalShifts = 0
    let totalPay = 0
    for (const w of rows) {
      const workerCount = w.workerName
        ? w.workerName
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean).length || 1
        : 1
      totalShifts += workerCount
      totalPay += w.totalAmount
      const prev = byRole.get(w.labourRole) ?? { shifts: 0, pay: 0 }
      byRole.set(w.labourRole, {
        shifts: prev.shifts + workerCount,
        pay: Math.round((prev.pay + w.totalAmount) * 100) / 100,
      })
    }
    return {
      totalShifts,
      totalPay: Math.round(totalPay * 100) / 100,
      byRole: Array.from(byRole.entries()),
    }
  }

  const activeTokens =
    selectedTokens.length > 0 ? selectedTokens : (filteredTokens ?? tokens)
  const activeDeliveries =
    selectedDeliveries.length > 0
      ? selectedDeliveries
      : (filteredDeliveries ?? deliveries)
  const activeLabourWorks =
    selectedLabourWorks.length > 0
      ? selectedLabourWorks
      : (filteredLabourWorks ?? labourWorks)

  const tokenStats = React.useMemo(
    () => computeTokenStats(activeTokens),
    [activeTokens]
  )

  const deliveryStats = React.useMemo(
    () => computeDeliveryStats(activeDeliveries),
    [activeDeliveries]
  )

  const labourWorkStats = React.useMemo(
    () => computeLabourWorkStats(activeLabourWorks),
    [activeLabourWorks]
  )

  function buildTokenExportSummary(rows: readonly TokenRow[]): unknown[][] {
    const stats = computeTokenStats(rows)
    const aoa: unknown[][] = [
      ["DYNAMIC STATISTICS SUMMARY (MANUFACTURING TOKENS)"],
      ["Total Tokens", rows.length],
      ["Total Bricks Manufactured (pcs)", stats.totalBricks],
      ["Total Cement Used (bags)", stats.totalCement],
      ["Total Pay", stats.totalPay],
    ]
    if (stats.byType.length > 0) {
      aoa.push([])
      aoa.push([
        "Brick Type",
        "Bricks Manufactured (pcs)",
        "Cement Used (bags)",
        "Total Pay",
      ])
      for (const [type, s] of stats.byType) {
        aoa.push([type, s.qty, s.cement, s.pay])
      }
    }
    return aoa
  }

  function buildDeliveryExportSummary(
    rows: readonly DeliveryRow[]
  ): unknown[][] {
    const stats = computeDeliveryStats(rows)
    const aoa: unknown[][] = [
      ["DYNAMIC STATISTICS SUMMARY (BRICKS DELIVERED)"],
      ["Total Deliveries", rows.length],
      ["Total Bricks Delivered (pcs)", stats.totalBricks],
      ["Total Pay", stats.totalPay],
      ["Total Driver Loads", stats.totalLoads],
    ]
    if (stats.byType.length > 0) {
      aoa.push([])
      aoa.push(["Brick Type", "Bricks Delivered (pcs)", "Total Pay"])
      for (const [type, s] of stats.byType) {
        aoa.push([type, s.qty, s.pay])
      }
    }
    if (stats.byDriver.length > 0) {
      aoa.push([])
      aoa.push(["Driver", "Total Loads"])
      for (const [driver, count] of stats.byDriver) {
        aoa.push([driver, count])
      }
    }
    return aoa
  }

  function buildLabourWorkExportSummary(
    rows: readonly LabourWorkRow[]
  ): unknown[][] {
    const stats = computeLabourWorkStats(rows)
    const aoa: unknown[][] = [
      ["DYNAMIC STATISTICS SUMMARY (DAY-WAGE LABOUR WORKS)"],
      ["Total Tokens", rows.length],
      ["Total Shifts (Role x Workers)", stats.totalShifts],
      ["Total Pay", stats.totalPay],
    ]
    if (stats.byRole.length > 0) {
      aoa.push([])
      aoa.push(["Role", "Total Shifts (Role x Workers)", "Total Pay"])
      for (const [role, s] of stats.byRole) {
        aoa.push([role, s.shifts, s.pay])
      }
    }
    return aoa
  }

  function toggleUnwrap(key: string) {
    setUnwrapBreakdown((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Manufacturing Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowStats((prev) => !prev)}
          >
            {showStats ? (
              <EyeOffIcon data-icon="inline-start" />
            ) : (
              <EyeIcon data-icon="inline-start" />
            )}
            {showStats ? "Hide Statistics" : "Show Statistics"}
          </Button>
          {showStats &&
            ((activeTab === "token" && selectedTokens.length > 0) ||
              (activeTab === "delivery" && selectedDeliveries.length > 0) ||
              (activeTab === "labour_work" &&
                selectedLabourWorks.length > 0)) && (
              <Badge variant="info">
                {activeTab === "token"
                  ? selectedTokens.length
                  : activeTab === "delivery"
                    ? selectedDeliveries.length
                    : selectedLabourWorks.length}{" "}
                selected
              </Badge>
            )}
        </div>
      </div>

      {showStats &&
        activeTab !== "manager_accounts" &&
        (isLoading ? (
          <div
            className={
              activeTab === "labour_work"
                ? "grid gap-4 sm:grid-cols-2"
                : "grid gap-4 sm:grid-cols-3"
            }
          >
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
            {activeTab !== "labour_work" && <CardSkeleton lines={2} />}
          </div>
        ) : activeTab === "token" ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Bricks Manufactured</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleUnwrap("mfg_bricks")}
                  >
                    {unwrapBreakdown.mfg_bricks ? (
                      <>
                        <ChevronUpIcon data-icon="inline-start" />
                        Wrap
                      </>
                    ) : (
                      <>
                        <ChevronDownIcon data-icon="inline-start" />
                        Unwrap
                      </>
                    )}
                  </Button>
                </CardDescription>
                <CardTitle>
                  {tokenStats.totalBricks.toLocaleString()} pcs
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrapBreakdown.mfg_bricks ? (
                  tokenStats.byType.length === 0 ? (
                    <span>No brick types logged yet.</span>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {tokenStats.byType.map(([type, stat]) => (
                        <div
                          key={type}
                          className="flex items-center justify-between"
                        >
                          <span>{type}</span>
                          <span className="font-mono font-medium text-foreground">
                            {stat.qty.toLocaleString()} pcs
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <span>
                    Across {tokenStats.byType.length} brick type(s) · Click
                    Unwrap for breakdown
                  </span>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Total Cement Used</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleUnwrap("mfg_cement")}
                  >
                    {unwrapBreakdown.mfg_cement ? (
                      <>
                        <ChevronUpIcon data-icon="inline-start" />
                        Wrap
                      </>
                    ) : (
                      <>
                        <ChevronDownIcon data-icon="inline-start" />
                        Unwrap
                      </>
                    )}
                  </Button>
                </CardDescription>
                <CardTitle>
                  {tokenStats.totalCement.toLocaleString()} bags
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrapBreakdown.mfg_cement ? (
                  tokenStats.byType.length === 0 ? (
                    <span>No cement usage logged yet.</span>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {tokenStats.byType.map(([type, stat]) => (
                        <div
                          key={type}
                          className="flex items-center justify-between"
                        >
                          <span>{type}</span>
                          <span className="font-mono font-medium text-foreground">
                            {stat.cement.toLocaleString()} bags
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <span>
                    Across {tokenStats.byType.length} brick type(s) · Click
                    Unwrap for breakdown
                  </span>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Total Pay (By Brick Type)</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleUnwrap("mfg_pay")}
                  >
                    {unwrapBreakdown.mfg_pay ? (
                      <>
                        <ChevronUpIcon data-icon="inline-start" />
                        Wrap
                      </>
                    ) : (
                      <>
                        <ChevronDownIcon data-icon="inline-start" />
                        Unwrap
                      </>
                    )}
                  </Button>
                </CardDescription>
                <CardTitle>{formatMoney(tokenStats.totalPay)}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrapBreakdown.mfg_pay ? (
                  tokenStats.byType.length === 0 ? (
                    <span>No payouts logged yet.</span>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {tokenStats.byType.map(([type, stat]) => (
                        <div
                          key={type}
                          className="flex items-center justify-between"
                        >
                          <span>{type}</span>
                          <span className="font-mono font-medium text-foreground">
                            {formatMoney(stat.pay)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <span>
                    Across {tokenStats.byType.length} brick type(s) · Click
                    Unwrap for breakdown
                  </span>
                )}
              </CardContent>
            </Card>
          </div>
        ) : activeTab === "delivery" ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Bricks Delivered</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleUnwrap("del_bricks")}
                  >
                    {unwrapBreakdown.del_bricks ? (
                      <>
                        <ChevronUpIcon data-icon="inline-start" />
                        Wrap
                      </>
                    ) : (
                      <>
                        <ChevronDownIcon data-icon="inline-start" />
                        Unwrap
                      </>
                    )}
                  </Button>
                </CardDescription>
                <CardTitle>
                  {deliveryStats.totalBricks.toLocaleString()} pcs
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrapBreakdown.del_bricks ? (
                  deliveryStats.byType.length === 0 ? (
                    <span>No brick types delivered yet.</span>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {deliveryStats.byType.map(([type, stat]) => (
                        <div
                          key={type}
                          className="flex items-center justify-between"
                        >
                          <span>{type}</span>
                          <span className="font-mono font-medium text-foreground">
                            {stat.qty.toLocaleString()} pcs
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <span>
                    Across {deliveryStats.byType.length} brick type(s) · Click
                    Unwrap for breakdown
                  </span>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Total Pay (By Brick Type)</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleUnwrap("del_pay")}
                  >
                    {unwrapBreakdown.del_pay ? (
                      <>
                        <ChevronUpIcon data-icon="inline-start" />
                        Wrap
                      </>
                    ) : (
                      <>
                        <ChevronDownIcon data-icon="inline-start" />
                        Unwrap
                      </>
                    )}
                  </Button>
                </CardDescription>
                <CardTitle>{formatMoney(deliveryStats.totalPay)}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrapBreakdown.del_pay ? (
                  deliveryStats.byType.length === 0 ? (
                    <span>No delivery payouts logged yet.</span>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {deliveryStats.byType.map(([type, stat]) => (
                        <div
                          key={type}
                          className="flex items-center justify-between"
                        >
                          <span>{type}</span>
                          <span className="font-mono font-medium text-foreground">
                            {formatMoney(stat.pay)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <span>
                    Across {deliveryStats.byType.length} brick type(s) · Click
                    Unwrap for breakdown
                  </span>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Total Loads (Driver Wise)</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleUnwrap("del_loads")}
                  >
                    {unwrapBreakdown.del_loads ? (
                      <>
                        <ChevronUpIcon data-icon="inline-start" />
                        Wrap
                      </>
                    ) : (
                      <>
                        <ChevronDownIcon data-icon="inline-start" />
                        Unwrap
                      </>
                    )}
                  </Button>
                </CardDescription>
                <CardTitle>
                  {deliveryStats.totalLoads.toLocaleString()} loads
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrapBreakdown.del_loads ? (
                  deliveryStats.byDriver.length === 0 ? (
                    <span>No driver loads logged yet.</span>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {deliveryStats.byDriver.map(([driver, count]) => (
                        <div
                          key={driver}
                          className="flex items-center justify-between"
                        >
                          <span>{driver}</span>
                          <span className="font-mono font-medium text-foreground">
                            {count} load(s)
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <span>
                    Across {deliveryStats.byDriver.length} driver(s) · Click
                    Unwrap for breakdown
                  </span>
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Total Shifts (By Role)</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleUnwrap("lw_shifts")}
                  >
                    {unwrapBreakdown.lw_shifts ? (
                      <>
                        <ChevronUpIcon data-icon="inline-start" />
                        Wrap
                      </>
                    ) : (
                      <>
                        <ChevronDownIcon data-icon="inline-start" />
                        Unwrap
                      </>
                    )}
                  </Button>
                </CardDescription>
                <CardTitle>
                  {labourWorkStats.totalShifts.toLocaleString()} shifts
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrapBreakdown.lw_shifts ? (
                  labourWorkStats.byRole.length === 0 ? (
                    <span>No shifts logged yet.</span>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {labourWorkStats.byRole.map(([role, stat]) => (
                        <div
                          key={role}
                          className="flex items-center justify-between"
                        >
                          <span>{role}</span>
                          <span className="font-mono font-medium text-foreground">
                            {stat.shifts} shift(s)
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <span>
                    Across {labourWorkStats.byRole.length} role(s) · Click
                    Unwrap for breakdown
                  </span>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Total Pay (By Role)</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleUnwrap("lw_pay")}
                  >
                    {unwrapBreakdown.lw_pay ? (
                      <>
                        <ChevronUpIcon data-icon="inline-start" />
                        Wrap
                      </>
                    ) : (
                      <>
                        <ChevronDownIcon data-icon="inline-start" />
                        Unwrap
                      </>
                    )}
                  </Button>
                </CardDescription>
                <CardTitle>{formatMoney(labourWorkStats.totalPay)}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrapBreakdown.lw_pay ? (
                  labourWorkStats.byRole.length === 0 ? (
                    <span>No day-wage payouts logged yet.</span>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {labourWorkStats.byRole.map(([role, stat]) => (
                        <div
                          key={role}
                          className="flex items-center justify-between"
                        >
                          <span>{role}</span>
                          <span className="font-mono font-medium text-foreground">
                            {formatMoney(stat.pay)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <span>
                    Across {labourWorkStats.byRole.length} role(s) · Click
                    Unwrap for breakdown
                  </span>
                )}
              </CardContent>
            </Card>
          </div>
        ))}

      <Tabs
        value={activeTab}
        className="flex flex-col gap-4"
        onValueChange={(v) => setActiveTab(v as ManufacturingTab)}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList
            className={
              showManagerAccountsTab
                ? "grid h-auto w-full grid-cols-4 sm:inline-flex sm:h-8 sm:w-fit"
                : "grid h-auto w-full grid-cols-3 sm:inline-flex sm:h-8 sm:w-fit"
            }
          >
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
            {showManagerAccountsTab && (
              <TabsTrigger value="manager_accounts" className="min-w-0 px-2 py-1.5 sm:px-3">
                <UsersIcon className="hidden sm:block" />
                <span className="truncate">Manager Accounts</span>
              </TabsTrigger>
            )}
          </TabsList>

          {canWrite && activeTab !== "manager_accounts" && (
            <Button type="button" disabled={isLoading} onClick={openAddDialog}>
              <PlusIcon data-icon="inline-start" />
              {activeTab === "token"
                ? "Add Token"
                : activeTab === "delivery"
                  ? "Add Delivery"
                  : "Add Day-Wage"}
            </Button>
          )}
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
                <DataTable
                  data={tokens}
                  getRowId={(row) => row.id}
                  getDateValue={(row) => row.workDate}
                  filterOptions={[
                    { value: "Day", label: "Day Shift" },
                    { value: "Night", label: "Night Shift" },
                  ]}
                  getFilterCategory={(row) => row.shift}
                  columns={[
                    {
                      id: "date",
                      header: "Date & Shift",
                      sortValue: (r) => r.workDate,
                      filterValue: (r) => `${r.workDate} ${r.shift}`,
                      className: "whitespace-nowrap",
                      cell: (row) => (
                        <div>
                          <div>{formatDisplayDate(row.workDate)}</div>
                          <Badge
                            variant={
                              (row.shift ?? "Day").toLowerCase() === "night"
                                ? "info"
                                : "warning"
                            }
                            className="mt-1"
                          >
                            {row.shift}
                          </Badge>
                        </div>
                      ),
                    },
                    {
                      id: "brickType",
                      header: "Brick Type",
                      sortValue: (r) => r.brickType,
                      filterValue: (r) => r.brickType,
                      className: "font-medium",
                      cell: (row) => row.brickType,
                    },
                    {
                      id: "qty",
                      header: "Qty & Cement",
                      sortValue: (r) => r.quantity,
                      className: "font-mono text-xs",
                      cell: (row) => (
                        <div>
                          <div>{row.quantity.toLocaleString()} pcs</div>
                          <div className="text-muted-foreground">
                            {row.cementBagsUsed} bags
                          </div>
                        </div>
                      ),
                    },
                    {
                      id: "labours",
                      header: "Labours",
                      filterValue: (r) => r.labours ?? "",
                      className: "max-w-44 text-xs text-muted-foreground",
                      cell: (row) => row.labours || "—",
                    },
                    {
                      id: "total",
                      header: "Total",
                      sortValue: (r) => r.totalAmount,
                      className: "font-mono",
                      cell: (row) => formatMoney(row.totalAmount),
                    },
                  ]}
                  getViewDetails={(row) => ({
                    title: `Token — ${row.brickType} (${formatDisplayDate(row.workDate)})`,
                    fields: [
                      { label: "Date", value: formatDisplayDate(row.workDate) },
                      { label: "Shift", value: row.shift },
                      { label: "Brick Type", value: row.brickType },
                      { label: "Quantity", value: `${row.quantity.toLocaleString()} pcs` },
                      { label: "Rate / Brick", value: formatMoney(row.ratePerBrick) },
                      { label: "Cement Bags Used", value: String(row.cementBagsUsed) },
                      { label: "Labours", value: row.labours || "—" },
                      { label: "Total Amount", value: formatMoney(row.totalAmount) },
                      { label: "Notes", value: row.notes || "—" },
                    ],
                  })}
                  getThermalData={
                    canThermalPrint
                      ? (row) => ({
                          tokenId: row.id.slice(0, 8).toUpperCase(),
                          tokenType: "Manufacturing",
                          date: row.workDate,
                          details: {
                            Shift: row.shift,
                            "Brick Type": row.brickType,
                            "Cement Bags": row.cementBagsUsed,
                            Labours: row.labours || "-",
                            "Total Amount": formatMoney(row.totalAmount),
                          },
                          amount: row.quantity,
                        })
                      : undefined
                  }
                  onEdit={canWrite ? (row) => openEditToken(row) : undefined}
                  onDelete={
                    canWrite
                      ? (row) =>
                          setDeletingItem({
                            kind: "token",
                            id: row.id,
                            label: `${row.brickType} (${formatDisplayDate(row.workDate)})`,
                          })
                      : undefined
                  }
                  onBulkDelete={
                    canWrite
                      ? (rows) => handleBulkDelete("token", rows)
                      : undefined
                  }
                  onPageSizeChange={(size) =>
                    void handleTabPageSizeChange("token", size)
                  }
                  labourOptions={labourProfiles}
                  getLabourValues={(row) => row.labours ?? ""}
                  onFilteredDataChange={setFilteredTokens}
                  onSelectedRowsChange={setSelectedTokens}
                  getExportSummaryRows={buildTokenExportSummary}
                  exportFileName="atl-manufacturing-tokens"
                />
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
                <DataTable
                  data={deliveries}
                  getRowId={(row) => row.id}
                  getDateValue={(row) => row.deliveryDate}
                  columns={[
                    {
                      id: "date",
                      header: "Date",
                      sortValue: (r) => r.deliveryDate,
                      filterValue: (r) => r.deliveryDate,
                      className: "whitespace-nowrap",
                      cell: (row) => formatDisplayDate(row.deliveryDate),
                    },
                    {
                      id: "destination",
                      header: "Destination",
                      sortValue: (r) => r.destination,
                      filterValue: (r) => r.destination,
                      className: "font-medium",
                      cell: (row) => (
                        <div>
                          <div>{row.destination}</div>
                          {(row.driver || row.vehicle) && (
                            <div className="text-xs font-normal text-muted-foreground">
                              {[row.driver, row.vehicle].filter(Boolean).join(" · ")}
                            </div>
                          )}
                        </div>
                      ),
                    },
                    {
                      id: "brick",
                      header: "Brick & Qty",
                      sortValue: (r) => r.quantity,
                      filterValue: (r) => r.brickType,
                      className: "text-xs",
                      cell: (row) => (
                        <div>
                          <div>
                            {row.brickType}
                            {row.deliveryWork ? ` · ${row.deliveryWork}` : ""}
                          </div>
                          <div className="font-mono text-muted-foreground">
                            {row.quantity.toLocaleString()} pcs
                          </div>
                        </div>
                      ),
                    },
                    {
                      id: "labours",
                      header: "Labours",
                      filterValue: (r) => r.labours ?? "",
                      className: "max-w-44 text-xs text-muted-foreground",
                      cell: (row) => row.labours || "—",
                    },
                    {
                      id: "total",
                      header: "Total",
                      sortValue: (r) => r.totalAmount,
                      className: "font-mono",
                      cell: (row) => formatMoney(row.totalAmount),
                    },
                  ]}
                  getViewDetails={(row) => ({
                    title: `Delivery — ${row.destination} (${formatDisplayDate(row.deliveryDate)})`,
                    fields: [
                      {
                        label: "Date",
                        value: formatDisplayDate(row.deliveryDate),
                      },
                      { label: "Destination", value: row.destination },
                      { label: "Driver", value: row.driver || "—" },
                      { label: "Vehicle", value: row.vehicle || "—" },
                      { label: "Brick Type", value: row.brickType },
                      { label: "Unload / Work", value: row.deliveryWork || "—" },
                      { label: "Quantity", value: `${row.quantity.toLocaleString()} pcs` },
                      { label: "Rate / Brick", value: formatMoney(row.ratePerBrick) },
                      { label: "Labours", value: row.labours || "—" },
                      { label: "Total Amount", value: formatMoney(row.totalAmount) },
                      { label: "Notes", value: row.notes || "—" },
                    ],
                  })}
                  getThermalData={
                    canThermalPrint
                      ? (row) => ({
                          tokenId: row.id.slice(0, 8).toUpperCase(),
                          tokenType: "Loading",
                          date: row.deliveryDate,
                          details: {
                            Destination: row.destination,
                            Driver: row.driver || "-",
                            Vehicle: row.vehicle || "-",
                            "Brick Type": row.brickType,
                            "Unload Work": row.deliveryWork || "-",
                            Labours: row.labours || "-",
                            "Total Amount": formatMoney(row.totalAmount),
                          },
                          amount: row.quantity,
                        })
                      : undefined
                  }
                  onEdit={canWrite ? (row) => openEditDelivery(row) : undefined}
                  extraActions={
                    canWrite
                      ? (row) => [
                          {
                            label: "Duplicate",
                            icon: <CopyIcon />,
                            onClick: () => setDuplicateTarget(row),
                          },
                        ]
                      : undefined
                  }
                  onDelete={
                    canWrite
                      ? (row) =>
                          setDeletingItem({
                            kind: "delivery",
                            id: row.id,
                            label: `${row.destination} (${formatDisplayDate(row.deliveryDate)})`,
                          })
                      : undefined
                  }
                  onBulkDelete={
                    canWrite
                      ? (rows) => handleBulkDelete("delivery", rows)
                      : undefined
                  }
                  onPageSizeChange={(size) =>
                    void handleTabPageSizeChange("delivery", size)
                  }
                  labourOptions={labourProfiles}
                  getLabourValues={(row) => row.labours ?? ""}
                  onFilteredDataChange={setFilteredDeliveries}
                  onSelectedRowsChange={setSelectedDeliveries}
                  getExportSummaryRows={buildDeliveryExportSummary}
                  exportFileName="atl-manufacturing-deliveries"
                />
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
                <DataTable
                  data={labourWorks}
                  getRowId={(row) => row.id}
                  getDateValue={(row) => row.workDate}
                  columns={[
                    {
                      id: "date",
                      header: "Date",
                      sortValue: (r) => r.workDate,
                      filterValue: (r) => r.workDate,
                      className: "whitespace-nowrap",
                      cell: (row) => formatDisplayDate(row.workDate),
                    },
                    {
                      id: "worker",
                      header: "Worker",
                      sortValue: (r) => r.workerName,
                      filterValue: (r) => r.workerName,
                      className: "font-medium",
                      cell: (row) => row.workerName,
                    },
                    {
                      id: "project",
                      header: "Project",
                      sortValue: (r) => r.project ?? "",
                      filterValue: (r) => r.project ?? "",
                      className: "text-xs text-muted-foreground",
                      cell: (row) => row.project || "—",
                    },
                    {
                      id: "role",
                      header: "Role",
                      sortValue: (r) => r.labourRole,
                      filterValue: (r) => r.labourRole,
                      cell: (row) => (
                        <Badge variant={getRoleBadgeVariant(row.labourRole)}>
                          {row.labourRole}
                        </Badge>
                      ),
                    },
                    {
                      id: "total",
                      header: "Total",
                      sortValue: (r) => r.totalAmount,
                      className: "font-mono",
                      cell: (row) => formatMoney(row.totalAmount),
                    },
                  ]}
                  getViewDetails={(row) => ({
                    title: `Day-Wage — ${row.workerName} (${formatDisplayDate(row.workDate)})`,
                    fields: [
                      { label: "Date", value: formatDisplayDate(row.workDate) },
                      { label: "Worker", value: row.workerName },
                      { label: "Project", value: row.project || "—" },
                      { label: "Role", value: row.labourRole },
                      { label: "Rate / Day", value: formatMoney(row.ratePerDay) },
                      { label: "Total Amount", value: formatMoney(row.totalAmount) },
                      { label: "Notes", value: row.notes || "—" },
                    ],
                  })}
                  getThermalData={
                    canThermalPrint
                      ? (row) => ({
                          tokenId: row.id.slice(0, 8).toUpperCase(),
                          tokenType: "Duty",
                          date: row.workDate,
                          details: {
                            Worker: row.workerName,
                            Project: row.project || "-",
                            Role: row.labourRole,
                            "Total Wage": formatMoney(row.totalAmount),
                          },
                          amount: 0,
                        })
                      : undefined
                  }
                  onEdit={
                    canWrite ? (row) => openEditLabourWork(row) : undefined
                  }
                  onDelete={
                    canWrite
                      ? (row) =>
                          setDeletingItem({
                            kind: "labour_work",
                            id: row.id,
                            label: `${row.workerName} (${formatDisplayDate(row.workDate)})`,
                          })
                      : undefined
                  }
                  onBulkDelete={
                    canWrite
                      ? (rows) => handleBulkDelete("labour_work", rows)
                      : undefined
                  }
                  onPageSizeChange={(size) =>
                    void handleTabPageSizeChange("labour_work", size)
                  }
                  labourOptions={labourProfiles}
                  getLabourValues={(row) => row.workerName}
                  onFilteredDataChange={setFilteredLabourWorks}
                  onSelectedRowsChange={setSelectedLabourWorks}
                  getExportSummaryRows={buildLabourWorkExportSummary}
                  exportFileName="atl-manufacturing-day-wages"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {showManagerAccountsTab && (
          <TabsContent value="manager_accounts">
            <ManagerAccountsPanel canWrite={canWrite} showStats={showStats} />
          </TabsContent>
        )}
      </Tabs>

      <Dialog open={isAddOpen} onOpenChange={(open) => !isSubmitting && setIsAddOpen(open)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingId
                ? activeTab === "token"
                  ? "Edit Brick Manufacturing Token"
                  : activeTab === "delivery"
                    ? "Edit Brick Delivery"
                    : "Edit Day-Wage Labour Work"
                : activeTab === "token"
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

              {activeTab === "labour_work" && (
                <Field>
                  <FieldLabel htmlFor="mfg-lw-project">Project</FieldLabel>
                  {projectOptions.length > 0 ? (
                    <Button
                      id="mfg-lw-project"
                      type="button"
                      variant="outline"
                      className="w-full justify-between font-normal"
                      onClick={() => {
                        setProjectSearch("")
                        setProjectPage(1)
                        setIsProjectPickerOpen(true)
                      }}
                    >
                      <span
                        className={
                          destinationInput
                            ? "truncate"
                            : "truncate text-muted-foreground"
                        }
                      >
                        {destinationInput || "Select active project"}
                      </span>
                      <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" />
                    </Button>
                  ) : (
                    <Input
                      id="mfg-lw-project"
                      value={destinationInput}
                      onChange={(e) => setDestinationInput(e.target.value)}
                      placeholder="Project name"
                      required
                    />
                  )}
                </Field>
              )}

              {activeTab === "delivery" && (
                <>
                  <Field>
                    <FieldLabel htmlFor="mfg-destination">
                      Destination Project
                    </FieldLabel>
                    {projectOptions.length > 0 ? (
                      <Button
                        id="mfg-destination"
                        type="button"
                        variant="outline"
                        className="w-full justify-between font-normal"
                        onClick={() => {
                          setProjectSearch("")
                          setProjectPage(1)
                          setIsProjectPickerOpen(true)
                        }}
                      >
                        <span
                          className={
                            destinationInput
                              ? "truncate"
                              : "truncate text-muted-foreground"
                          }
                        >
                          {destinationInput || "Select active project"}
                        </span>
                        <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" />
                      </Button>
                    ) : (
                      <Input
                        id="mfg-destination"
                        value={destinationInput}
                        onChange={(e) => setDestinationInput(e.target.value)}
                        placeholder="Project name"
                        required
                      />
                    )}
                  </Field>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="mfg-del-vehicle">Vehicle</FieldLabel>
                      {vehicleOptions.length > 0 ? (
                        <Select
                          items={[
                            { value: null, label: "Select vehicle" },
                            { value: "__none__", label: "None" },
                            ...vehicleOptions,
                          ]}
                          value={vehicleInput || null}
                          onValueChange={(val) => {
                            const next = val ?? ""
                            setVehicleInput(next)
                          }}
                        >
                          <SelectTrigger id="mfg-del-vehicle" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="__none__">None</SelectItem>
                              {vehicleOptions.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                  {item.label}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          id="mfg-del-vehicle"
                          value={vehicleInput}
                          onChange={(e) => setVehicleInput(e.target.value)}
                          placeholder="Vehicle reg no"
                        />
                      )}
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="mfg-del-driver">Driver</FieldLabel>
                      {driverOptions.length > 0 ? (
                        <Select
                          items={[
                            { value: null, label: "Select driver" },
                            { value: "__none__", label: "None" },
                            ...driverOptions,
                          ]}
                          value={driverInput || null}
                          onValueChange={(val) => setDriverInput(val ?? "")}
                        >
                          <SelectTrigger id="mfg-del-driver" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="__none__">None</SelectItem>
                              {driverOptions.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                  {item.label}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          id="mfg-del-driver"
                          value={driverInput}
                          onChange={(e) => setDriverInput(e.target.value)}
                          placeholder="Driver name"
                        />
                      )}
                    </Field>
                  </div>
                </>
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

              {activeTab === "delivery" && (
                <Field>
                  <FieldLabel htmlFor="mfg-delivery-work">
                    Unload / Work Type
                  </FieldLabel>
                  {deliveryWorkOptions.length > 0 ? (
                    <Select
                      items={[
                        { value: null, label: "Select unload work / floor" },
                        ...deliveryWorkOptions,
                      ]}
                      value={deliveryWorkInput || null}
                      onValueChange={(val) => {
                        const next = val ?? ""
                        setDeliveryWorkInput(next)
                        const found = deliveryWorkOptions.find(
                          (o) => o.value === next
                        )
                        if (found) setRateInput(String(found.costPerBrick))
                      }}
                    >
                      <SelectTrigger id="mfg-delivery-work" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {deliveryWorkOptions.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      id="mfg-delivery-work"
                      value={deliveryWorkInput}
                      onChange={(e) => setDeliveryWorkInput(e.target.value)}
                      placeholder="e.g. Ground Floor, First Floor"
                    />
                  )}
                </Field>
              )}

              <div
                className={
                  activeTab === "labour_work"
                    ? "grid grid-cols-1 gap-3"
                    : "grid grid-cols-1 gap-3 sm:grid-cols-2"
                }
              >
                {activeTab !== "labour_work" && (
                  <Field>
                    <FieldLabel htmlFor="mfg-qty">Quantity (pcs)</FieldLabel>
                    <Input
                      id="mfg-qty"
                      type="number"
                      min="1"
                      step="1"
                      value={qtyOrDaysInput}
                      onChange={(e) => setQtyOrDaysInput(e.target.value)}
                      required
                    />
                  </Field>
                )}

                <Field>
                  <FieldLabel htmlFor="mfg-rate">
                    {activeTab === "labour_work" ? "Rate / Day" : "Rate / Brick"}
                  </FieldLabel>
                  <div className="flex items-center gap-1.5">
                    <Input
                      id="mfg-rate"
                      type="number"
                      min="0"
                      step="0.01"
                      value={rateInput}
                      readOnly={!isRateUnlocked}
                      className={!isRateUnlocked ? "bg-muted/50" : undefined}
                      onChange={(e) => setRateInput(e.target.value)}
                      required
                    />
                    {!isRateUnlocked && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Edit rate"
                        onClick={() => setIsRateConfirmOpen(true)}
                      >
                        <PencilIcon />
                      </Button>
                    )}
                  </div>
                </Field>
              </div>

              {activeTab === "token" && (
                <Field>
                  <FieldLabel htmlFor="mfg-cement-bags">
                    Cement Bags Used
                  </FieldLabel>
                  <Input
                    id="mfg-cement-bags"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0"
                    value={cementBagsInput}
                    onChange={(e) => setCementBagsInput(e.target.value)}
                    required
                  />
                </Field>
              )}

              <Field>
                <FieldLabel>Labours</FieldLabel>
                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="justify-between"
                    onClick={() => {
                      setLabourSearch("")
                      setLabourPage(1)
                      setIsLabourPickerOpen(true)
                    }}
                  >
                    <span className="flex items-center gap-2">
                      <UsersIcon />
                      <span>
                        {tokenLabours.length > 0
                          ? `${tokenLabours.length} Labour(s) Selected`
                          : "Select Labours"}
                      </span>
                    </span>
                  </Button>
                  {tokenLabours.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {tokenLabours.map((name) => (
                        <Badge key={name} variant="secondary">
                          {name}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </Field>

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
                {!editingId && <PlusIcon data-icon="inline-start" />}
                {isSubmitting
                  ? editingId
                    ? "Updating..."
                    : "Saving..."
                  : editingId
                    ? "Update"
                    : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isLabourPickerOpen} onOpenChange={setIsLabourPickerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Select Labours</DialogTitle>
            <DialogDescription>
              Tick the labours who worked on this manufacturing token (
              {tokenLabours.length} selected).
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={labourSearch}
                onChange={(e) => {
                  setLabourSearch(e.target.value)
                  setLabourPage(1)
                }}
                placeholder="Search labours..."
                className="pl-8"
              />
            </div>

            {paginatedLabours.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                {labourProfiles.length === 0
                  ? "No labour profiles added yet. Add labours in Profiles & Access first."
                  : "No labours match your search."}
              </p>
            ) : (
              <div className="flex flex-col divide-y rounded-md border">
                {paginatedLabours.map((item) => {
                  const checked = tokenLabours.includes(item.value)
                  const checkboxId = `mfg-popup-labour-${item.value}`
                  return (
                    <Label
                      key={item.value}
                      htmlFor={checkboxId}
                      className="flex cursor-pointer items-center gap-2.5 px-3 py-2.5 text-xs font-normal hover:bg-muted/50"
                    >
                      <Checkbox
                        id={checkboxId}
                        checked={checked}
                        onCheckedChange={(next) =>
                          toggleTokenLabour(item.value, Boolean(next))
                        }
                      />
                      <FlippableAvatar
                        size="sm"
                        image={item.image}
                        dicebearUrl={item.dicebearUrl}
                        seed={item.email || item.label}
                        name={item.label}
                        initials={getInitials(item.label)}
                      />
                      <span className="truncate">{item.label}</span>
                    </Label>
                  )
                })}
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Page {safeLabourPage} of {totalLabourPages}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Previous labours page"
                  disabled={safeLabourPage <= 1}
                  onClick={() => setLabourPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeftIcon />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Next labours page"
                  disabled={safeLabourPage >= totalLabourPages}
                  onClick={() =>
                    setLabourPage((p) => Math.min(totalLabourPages, p + 1))
                  }
                >
                  <ChevronRightIcon />
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" onClick={() => setIsLabourPickerOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isProjectPickerOpen} onOpenChange={setIsProjectPickerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Select Active Project</DialogTitle>
            <DialogDescription>
              Choose an active construction project for this brick delivery.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={projectSearch}
                onChange={(e) => {
                  setProjectSearch(e.target.value)
                  setProjectPage(1)
                }}
                placeholder="Search projects..."
                className="pl-8"
              />
            </div>

            {paginatedProjects.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                {projectOptions.length === 0
                  ? "No active construction projects found."
                  : "No projects match your search."}
              </p>
            ) : (
              <div className="flex flex-col divide-y rounded-md border">
                {paginatedProjects.map((item) => {
                  const selected = destinationInput === item.value
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => {
                        setDestinationInput(item.value)
                        if (activeTab === "delivery") {
                          const reqs = item.brickRequirements ?? []
                          if (reqs.length > 0) {
                            const stillValid = reqs.some(
                              (r) => r.brickType === typeInput
                            )
                            if (!stillValid) {
                              handleTypeSelect(reqs[0].brickType)
                            }
                          }
                        }
                        setIsProjectPickerOpen(false)
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-left text-xs transition-colors hover:bg-muted/50 ${selected ? "bg-muted font-medium" : ""
                        }`}
                    >
                      <span className="truncate">{item.label}</span>
                      {selected && (
                        <Badge variant="success" className="ml-2 shrink-0">
                          Selected
                        </Badge>
                      )}
                    </button>
                  )
                })}
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Page {safeProjectPage} of {totalProjectPages}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Previous projects page"
                  disabled={safeProjectPage <= 1}
                  onClick={() => setProjectPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeftIcon />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Next projects page"
                  disabled={safeProjectPage >= totalProjectPages}
                  onClick={() =>
                    setProjectPage((p) => Math.min(totalProjectPages, p + 1))
                  }
                >
                  <ChevronRightIcon />
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsProjectPickerOpen(false)}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isRateConfirmOpen} onOpenChange={setIsRateConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Configured Rate?</DialogTitle>
            <DialogDescription>
              This rate is pre-filled from Settings. Do you want to unlock it
              and enter a custom rate for this entry?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsRateConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                setIsRateUnlocked(true)
                setIsRateConfirmOpen(false)
              }}
            >
              Unlock Rate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(duplicateTarget)}
        onOpenChange={(open) => {
          if (!open) setDuplicateTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Duplicate Brick Delivery?</DialogTitle>
            <DialogDescription>
              Create a new Brick Delivery pre-filled with{" "}
              {duplicateTarget?.destination} ({duplicateTarget?.brickType} —{" "}
              {duplicateTarget?.quantity.toLocaleString("en-IN")} pcs)?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDuplicateTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (duplicateTarget) {
                  openDuplicateDelivery(duplicateTarget)
                }
                setDuplicateTarget(null)
              }}
            >
              Proceed
            </Button>
          </DialogFooter>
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
