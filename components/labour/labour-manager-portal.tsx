"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircleIcon,
  CalendarCheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  IndianRupeeIcon,
  PlusIcon,
  SearchIcon,
  UsersIcon,
  WalletIcon,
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
import { Checkbox } from "@/components/ui/checkbox"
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
import { FlippableAvatar } from "@/components/ui/flippable-avatar"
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
import { CardSkeleton, TableSkeleton } from "@/components/ui/skeleton-presets"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatDisplayDate } from "@/lib/utils"

interface LabourProfileRow {
  id: string
  name: string
  email: string
  phone: string | null
  image: string | null
  dicebearUrl: string | null
  joinedDate: string | null
  aadharNumber: string | null
  labourManagerId: string | null
  isActive: boolean
}

interface AttendanceRow {
  id: string
  attendanceDate: string
  labourId: string
  labourName: string
  shift: string
  status: "present" | "half_day" | "absent"
  tokenRef: string | null
  notes: string | null
}

interface LedgerRow {
  id: string
  entryDate: string
  labourId: string
  labourName: string
  entryType: "advance" | "payout"
  amount: number
  notes: string | null
}

interface DayWageRow {
  id: string
  workDate: string
  workerName: string
  project: string | null
  labourRole: string
  ratePerDay: number
  totalAmount: number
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

function getInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "LB"
  )
}

export function LabourManagerPortal() {
  const [activeTab, setActiveTab] = React.useState<
    "labours" | "attendance" | "ledger" | "works"
  >("labours")
  const [labours, setLabours] = React.useState<LabourProfileRow[]>([])
  const [attendance, setAttendance] = React.useState<AttendanceRow[]>([])
  const [ledger, setLedger] = React.useState<LedgerRow[]>([])
  const [dayWages, setDayWages] = React.useState<DayWageRow[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const submitLockRef = React.useRef(false)
  const [error, setError] = React.useState<string | null>(null)

  // Attendance Add/Edit Dialog
  const [isAttendanceOpen, setIsAttendanceOpen] = React.useState(false)
  const [editingAttendanceId, setEditingAttendanceId] = React.useState<
    string | null
  >(null)
  const [attDate, setAttDate] = React.useState(todayIso)
  const [attShift, setAttShift] = React.useState("Day")
  const [attStatus, setAttStatus] = React.useState<
    "present" | "half_day" | "absent"
  >("present")
  const [attTokenRef, setAttTokenRef] = React.useState("")
  const [attNotes, setAttNotes] = React.useState("")
  const [selectedLabourIds, setSelectedLabourIds] = React.useState<string[]>(
    []
  )
  const [labourSearch, setLabourSearch] = React.useState("")
  const [labourPage, setLabourPage] = React.useState(1)

  // Ledger Add/Edit Dialog
  const [isLedgerOpen, setIsLedgerOpen] = React.useState(false)
  const [editingLedgerId, setEditingLedgerId] = React.useState<string | null>(
    null
  )
  const [ledgerDate, setLedgerDate] = React.useState(todayIso)
  const [ledgerLabourId, setLedgerLabourId] = React.useState("")
  const [ledgerType, setLedgerType] = React.useState<"advance" | "payout">(
    "advance"
  )
  const [ledgerAmount, setLedgerAmount] = React.useState("")
  const [ledgerNotes, setLedgerNotes] = React.useState("")
  const [formError, setFormError] = React.useState<string | null>(null)

  // Delete confirmation
  const [deletingItem, setDeletingItem] = React.useState<{
    kind: "attendance" | "ledger"
    id: string
    label: string
  } | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const res = await fetch("/api/labour-portal?scope=manager&limit=10")
        const data = (await res.json()) as {
          labours?: LabourProfileRow[]
          attendance?: AttendanceRow[]
          ledger?: LedgerRow[]
          dayWages?: DayWageRow[]
          error?: string
        }
        if (cancelled) return
        if (!res.ok) {
          setError(data.error ?? "Could not load Labour Manager portal.")
          return
        }
        setLabours(data.labours ?? [])
        setAttendance(data.attendance ?? [])
        setLedger(data.ledger ?? [])
        setDayWages(data.dayWages ?? [])
      } catch {
        if (!cancelled) setError("Network error while loading Labour Manager portal.")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const labourMap = React.useMemo(
    () => new Map(labours.map((l) => [l.id, l])),
    [labours]
  )

  const labourSelectItems = React.useMemo(
    () => labours.map((l) => ({ value: l.id, label: l.name })),
    [labours]
  )

  const filteredLaboursForPicker = React.useMemo(() => {
    const q = labourSearch.trim().toLowerCase()
    if (!q) return labours
    return labours.filter((l) => l.name.toLowerCase().includes(q))
  }, [labours, labourSearch])

  const LABOURS_PER_PAGE = 5
  const totalLabourPages = Math.max(
    1,
    Math.ceil(filteredLaboursForPicker.length / LABOURS_PER_PAGE)
  )
  const safeLabourPage = Math.min(labourPage, totalLabourPages)
  const paginatedLaboursForPicker = filteredLaboursForPicker.slice(
    (safeLabourPage - 1) * LABOURS_PER_PAGE,
    safeLabourPage * LABOURS_PER_PAGE
  )

  function openNewAttendance() {
    setFormError(null)
    setEditingAttendanceId(null)
    setAttDate(todayIso())
    setAttShift("Day")
    setAttStatus("present")
    setAttTokenRef("")
    setAttNotes("")
    setSelectedLabourIds([])
    setLabourSearch("")
    setLabourPage(1)
    setIsAttendanceOpen(true)
  }

  function openEditAttendance(row: AttendanceRow) {
    setFormError(null)
    setEditingAttendanceId(row.id)
    setAttDate(row.attendanceDate)
    setAttShift(row.shift)
    setAttStatus(row.status)
    setAttTokenRef(row.tokenRef ?? "")
    setAttNotes(row.notes ?? "")
    setSelectedLabourIds([row.labourId])
    setIsAttendanceOpen(true)
  }

  function openNewLedger() {
    setFormError(null)
    setEditingLedgerId(null)
    setLedgerDate(todayIso())
    setLedgerLabourId(labours[0]?.id ?? "")
    setLedgerType("advance")
    setLedgerAmount("")
    setLedgerNotes("")
    setIsLedgerOpen(true)
  }

  function openEditLedger(row: LedgerRow) {
    setFormError(null)
    setEditingLedgerId(row.id)
    setLedgerDate(row.entryDate)
    setLedgerLabourId(row.labourId)
    setLedgerType(row.entryType)
    setLedgerAmount(String(row.amount))
    setLedgerNotes(row.notes ?? "")
    setIsLedgerOpen(true)
  }

  async function handleAttendanceSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()
    if (submitLockRef.current || isSubmitting) return
    setFormError(null)

    if (!attDate || (!editingAttendanceId && selectedLabourIds.length === 0)) {
      setFormError("Select a date and at least one labour.")
      return
    }

    submitLockRef.current = true
    setIsSubmitting(true)
    try {
      const res = await fetch("/api/labour-portal", {
        method: editingAttendanceId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingAttendanceId
            ? {
                kind: "attendance",
                id: editingAttendanceId,
                attendanceDate: attDate,
                shift: attShift,
                status: attStatus,
                tokenRef: attTokenRef.trim() || null,
                notes: attNotes.trim() || null,
              }
            : {
                kind: "attendance",
                attendanceDate: attDate,
                labourIds: selectedLabourIds,
                shift: attShift,
                status: attStatus,
                tokenRef: attTokenRef.trim() || null,
                notes: attNotes.trim() || null,
              }
        ),
      })
      const data = (await res.json()) as {
        item?: AttendanceRow
        items?: AttendanceRow[]
        error?: string
      }
      if (!res.ok) {
        setFormError(data.error ?? "Failed to save attendance.")
        return
      }
      if (editingAttendanceId && data.item) {
        setAttendance((prev) =>
          prev.map((a) => (a.id === data.item!.id ? data.item! : a))
        )
      } else {
        const added = data.items ?? (data.item ? [data.item] : [])
        setAttendance((prev) => [...added, ...prev])
      }
      setIsAttendanceOpen(false)
    } catch {
      setFormError("Network error while saving attendance.")
    } finally {
      submitLockRef.current = false
      setIsSubmitting(false)
    }
  }

  async function handleLedgerSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLockRef.current || isSubmitting) return
    setFormError(null)

    const amount = Number(ledgerAmount)
    if (
      !ledgerDate ||
      !ledgerLabourId ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setFormError("Date, labour, and a positive amount are required.")
      return
    }

    submitLockRef.current = true
    setIsSubmitting(true)
    try {
      const res = await fetch("/api/labour-portal", {
        method: editingLedgerId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingLedgerId
            ? {
                kind: "ledger",
                id: editingLedgerId,
                entryDate: ledgerDate,
                entryType: ledgerType,
                amount,
                notes: ledgerNotes.trim() || null,
              }
            : {
                kind: "ledger",
                entryDate: ledgerDate,
                labourId: ledgerLabourId,
                entryType: ledgerType,
                amount,
                notes: ledgerNotes.trim() || null,
              }
        ),
      })
      const data = (await res.json()) as { item?: LedgerRow; error?: string }
      if (!res.ok || !data.item) {
        setFormError(data.error ?? "Failed to save ledger entry.")
        return
      }
      if (editingLedgerId) {
        setLedger((prev) =>
          prev.map((l) => (l.id === data.item!.id ? data.item! : l))
        )
      } else {
        setLedger((prev) => [data.item!, ...prev])
      }
      setIsLedgerOpen(false)
    } catch {
      setFormError("Network error while saving ledger entry.")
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
        `/api/labour-portal?id=${encodeURIComponent(deletingItem.id)}&kind=${deletingItem.kind}`,
        { method: "DELETE" }
      )
      if (!res.ok) return
      if (deletingItem.kind === "attendance") {
        setAttendance((prev) => prev.filter((a) => a.id !== deletingItem.id))
      } else {
        setLedger((prev) => prev.filter((l) => l.id !== deletingItem.id))
      }
      setDeletingItem(null)
    } finally {
      setIsDeleting(false)
    }
  }

  const totalAdvancesAndPayouts = ledger.reduce((s, l) => s + l.amount, 0)

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Labour Manager Portal</AlertTitle>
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
                <span>Assigned Labours</span>
                <UsersIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{labours.length} Labours</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Active team members under your supervision
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Attendance Logs</span>
                <CalendarCheckIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{attendance.length} Entries</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Shift attendance &amp; token mapping records
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Advances &amp; Payouts</span>
                <IndianRupeeIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{formatMoney(totalAdvancesAndPayouts)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Across {ledger.length} ledger transactions
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs
        value={activeTab}
        className="flex flex-col gap-4"
        onValueChange={(v) =>
          setActiveTab(v as "labours" | "attendance" | "ledger" | "works")
        }
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="grid h-auto w-full grid-cols-2 sm:inline-flex sm:h-8 sm:w-fit sm:grid-cols-4">
            <TabsTrigger value="labours" className="min-w-0 px-2 py-1.5 sm:px-3">
              <span className="truncate">My Labours</span>
            </TabsTrigger>
            <TabsTrigger
              value="attendance"
              className="min-w-0 px-2 py-1.5 sm:px-3"
            >
              <span className="truncate">Attendance</span>
            </TabsTrigger>
            <TabsTrigger value="ledger" className="min-w-0 px-2 py-1.5 sm:px-3">
              <span className="truncate">Advances &amp; Payouts</span>
            </TabsTrigger>
            <TabsTrigger value="works" className="min-w-0 px-2 py-1.5 sm:px-3">
              <span className="truncate">Day-Wages</span>
            </TabsTrigger>
          </TabsList>

          {activeTab === "attendance" && (
            <Button
              type="button"
              disabled={isLoading || labours.length === 0}
              onClick={openNewAttendance}
            >
              <PlusIcon data-icon="inline-start" />
              Mark Attendance
            </Button>
          )}
          {activeTab === "ledger" && (
            <Button
              type="button"
              disabled={isLoading || labours.length === 0}
              onClick={openNewLedger}
            >
              <PlusIcon data-icon="inline-start" />
              Record Advance / Payout
            </Button>
          )}
        </div>

        <TabsContent value="labours">
          <Card>
            <CardHeader>
              <CardTitle>Assigned Labours</CardTitle>
              <CardDescription>
                Labours assigned to you with Aadhar, join date, and individual
                portal links.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={5} rows={4} />
              ) : labours.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <UsersIcon />
                    </EmptyMedia>
                    <EmptyTitle>No labours assigned yet</EmptyTitle>
                    <EmptyDescription>
                      Assign a Labour Manager to labour profiles in Profiles
                      &amp; Access.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <DataTable
                  data={labours}
                  getRowId={(l) => l.id}
                  columns={[
                    {
                      id: "name",
                      header: "Labour",
                      sortValue: (l) => l.name,
                      filterValue: (l) => `${l.name} ${l.phone ?? ""}`,
                      cell: (l) => (
                        <div className="flex items-center gap-2.5">
                          <FlippableAvatar
                            size="sm"
                            image={l.image}
                            dicebearUrl={l.dicebearUrl}
                            seed={l.email || l.name}
                            name={l.name}
                            initials={getInitials(l.name)}
                          />
                          <div className="min-w-0">
                            <div className="truncate font-medium">{l.name}</div>
                            <div className="truncate text-xs text-muted-foreground">
                              {l.phone ?? l.email}
                            </div>
                          </div>
                        </div>
                      ),
                    },
                    {
                      id: "joined",
                      header: "Joined Date",
                      sortValue: (l) => l.joinedDate ?? "",
                      cell: (l) => formatDisplayDate(l.joinedDate),
                    },
                    {
                      id: "aadhar",
                      header: "Aadhar",
                      className: "font-mono text-xs",
                      cell: (l) => l.aadharNumber ?? "—",
                    },
                    {
                      id: "status",
                      header: "Status",
                      cell: (l) => (
                        <Badge variant={l.isActive ? "success" : "secondary"}>
                          {l.isActive ? "Active" : "Inactive"}
                        </Badge>
                      ),
                    },
                    {
                      id: "portal",
                      header: "Portal",
                      cell: (l) => (
                        <Button
                          nativeButton={false}
                          render={<Link href={`/labour?labourId=${l.id}`} />}
                          variant="ghost"
                          size="xs"
                        >
                          <ExternalLinkIcon data-icon="inline-start" />
                          View
                        </Button>
                      ),
                    },
                  ]}
                  exportFileName="atl-assigned-labours"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <Card>
            <CardHeader>
              <CardTitle>Attendance &amp; Shift Mapping</CardTitle>
              <CardDescription>
                Daily shift attendance and optional manufacturing token mapping.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={5} rows={4} />
              ) : attendance.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CalendarCheckIcon />
                    </EmptyMedia>
                    <EmptyTitle>No attendance marked yet</EmptyTitle>
                    <EmptyDescription>
                      Click &ldquo;Mark Attendance&rdquo; to log daily shifts.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <DataTable
                  data={attendance}
                  getRowId={(a) => a.id}
                  getDateValue={(a) => a.attendanceDate}
                  filterOptions={[
                    { value: "present", label: "Present" },
                    { value: "half_day", label: "Half Day" },
                    { value: "absent", label: "Absent" },
                  ]}
                  getFilterCategory={(a) => a.status}
                  columns={[
                    {
                      id: "date",
                      header: "Date",
                      sortValue: (a) => a.attendanceDate,
                      cell: (a) => (
                        <div>
                          <div>{formatDisplayDate(a.attendanceDate)}</div>
                          <Badge
                            variant={a.shift === "Night" ? "info" : "warning"}
                            className="mt-1"
                          >
                            {a.shift}
                          </Badge>
                        </div>
                      ),
                    },
                    {
                      id: "labour",
                      header: "Labour",
                      sortValue: (a) => a.labourName,
                      filterValue: (a) => a.labourName,
                      cell: (a) => {
                        const prof = labourMap.get(a.labourId)
                        return (
                          <div className="flex items-center gap-2">
                            <FlippableAvatar
                              size="sm"
                              image={prof?.image}
                              dicebearUrl={prof?.dicebearUrl}
                              seed={prof?.email || a.labourName}
                              name={a.labourName}
                              initials={getInitials(a.labourName)}
                            />
                            <span className="font-medium">{a.labourName}</span>
                          </div>
                        )
                      },
                    },
                    {
                      id: "status",
                      header: "Status",
                      sortValue: (a) => a.status,
                      cell: (a) => (
                        <Badge
                          variant={
                            a.status === "present"
                              ? "success"
                              : a.status === "half_day"
                                ? "warning"
                                : "destructive"
                          }
                        >
                          {a.status === "half_day"
                            ? "Half Day"
                            : a.status === "present"
                              ? "Present"
                              : "Absent"}
                        </Badge>
                      ),
                    },
                    {
                      id: "token",
                      header: "Token / Ref",
                      className: "text-xs text-muted-foreground",
                      cell: (a) => a.tokenRef || "—",
                    },
                  ]}
                  getViewDetails={(a) => ({
                    title: `${a.labourName} (${formatDisplayDate(a.attendanceDate)})`,
                    fields: [
                      {
                        label: "Date",
                        value: formatDisplayDate(a.attendanceDate),
                      },
                      { label: "Labour", value: a.labourName },
                      { label: "Shift", value: a.shift },
                      { label: "Status", value: a.status },
                      { label: "Token Ref", value: a.tokenRef || "—" },
                      { label: "Notes", value: a.notes || "—" },
                    ],
                  })}
                  onEdit={openEditAttendance}
                  onDelete={(a) =>
                    setDeletingItem({
                      kind: "attendance",
                      id: a.id,
                      label: `${a.labourName} (${formatDisplayDate(a.attendanceDate)})`,
                    })
                  }
                  exportFileName="atl-labour-attendance"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ledger">
          <Card>
            <CardHeader>
              <CardTitle>Advances &amp; Payouts Ledger</CardTitle>
              <CardDescription>
                Track cash advances and wage payouts per labour.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={4} rows={4} />
              ) : ledger.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <WalletIcon />
                    </EmptyMedia>
                    <EmptyTitle>No ledger entries yet</EmptyTitle>
                    <EmptyDescription>
                      Click &ldquo;Record Advance / Payout&rdquo; to log a
                      transaction.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <DataTable
                  data={ledger}
                  getRowId={(l) => l.id}
                  getDateValue={(l) => l.entryDate}
                  filterOptions={[
                    { value: "advance", label: "Advance" },
                    { value: "payout", label: "Payout" },
                  ]}
                  getFilterCategory={(l) => l.entryType}
                  columns={[
                    {
                      id: "date",
                      header: "Date",
                      sortValue: (l) => l.entryDate,
                      cell: (l) => formatDisplayDate(l.entryDate),
                    },
                    {
                      id: "labour",
                      header: "Labour",
                      sortValue: (l) => l.labourName,
                      filterValue: (l) => l.labourName,
                      className: "font-medium",
                      cell: (l) => l.labourName,
                    },
                    {
                      id: "type",
                      header: "Type",
                      sortValue: (l) => l.entryType,
                      cell: (l) => (
                        <Badge
                          variant={
                            l.entryType === "payout" ? "success" : "warning"
                          }
                        >
                          {l.entryType === "payout" ? "Payout" : "Advance"}
                        </Badge>
                      ),
                    },
                    {
                      id: "amount",
                      header: "Amount",
                      sortValue: (l) => l.amount,
                      className: "font-mono",
                      cell: (l) => formatMoney(l.amount),
                    },
                  ]}
                  getViewDetails={(l) => ({
                    title: `${l.labourName} — ${l.entryType}`,
                    fields: [
                      { label: "Date", value: formatDisplayDate(l.entryDate) },
                      { label: "Labour", value: l.labourName },
                      { label: "Type", value: l.entryType },
                      { label: "Amount", value: formatMoney(l.amount) },
                      { label: "Notes", value: l.notes || "—" },
                    ],
                  })}
                  onEdit={openEditLedger}
                  onDelete={(l) =>
                    setDeletingItem({
                      kind: "ledger",
                      id: l.id,
                      label: `${l.labourName} (${formatMoney(l.amount)})`,
                    })
                  }
                  exportFileName="atl-labour-ledger"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="works">
          <Card>
            <CardHeader>
              <CardTitle>Recent Day-Wage Works</CardTitle>
              <CardDescription>
                Day-wage logs from Manufacturing synced for tracking.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={5} rows={4} />
              ) : (
                <DataTable
                  data={dayWages}
                  getRowId={(w) => w.id}
                  getDateValue={(w) => w.workDate}
                  columns={[
                    {
                      id: "date",
                      header: "Date",
                      sortValue: (w) => w.workDate,
                      cell: (w) => formatDisplayDate(w.workDate),
                    },
                    {
                      id: "worker",
                      header: "Labours",
                      sortValue: (w) => w.workerName,
                      filterValue: (w) => w.workerName,
                      cell: (w) => w.workerName,
                    },
                    {
                      id: "project",
                      header: "Project",
                      cell: (w) => w.project || "—",
                    },
                    {
                      id: "role",
                      header: "Role",
                      cell: (w) => <Badge variant="info">{w.labourRole}</Badge>,
                    },
                    {
                      id: "total",
                      header: "Total",
                      sortValue: (w) => w.totalAmount,
                      className: "font-mono",
                      cell: (w) => formatMoney(w.totalAmount),
                    },
                  ]}
                  exportFileName="atl-manager-day-wages"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Attendance Modal */}
      <Dialog
        open={isAttendanceOpen}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setIsAttendanceOpen(false)
        }}
      >
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingAttendanceId ? "Edit Attendance" : "Mark Attendance"}
            </DialogTitle>
            <DialogDescription>
              Select shift, attendance status, and optional manufacturing token
              reference.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAttendanceSubmit} className="flex flex-col gap-4">
            <FieldGroup>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="att-date">Date</FieldLabel>
                  <Input
                    id="att-date"
                    type="date"
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="att-shift">Shift</FieldLabel>
                  <Select
                    items={[
                      { value: "Day", label: "Day" },
                      { value: "Night", label: "Night" },
                    ]}
                    value={attShift}
                    onValueChange={(v) => v && setAttShift(v)}
                  >
                    <SelectTrigger id="att-shift" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="Day">Day</SelectItem>
                        <SelectItem value="Night">Night</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="att-status">Status</FieldLabel>
                  <Select
                    items={[
                      { value: "present", label: "Present" },
                      { value: "half_day", label: "Half Day" },
                      { value: "absent", label: "Absent" },
                    ]}
                    value={attStatus}
                    onValueChange={(v) =>
                      v && setAttStatus(v as "present" | "half_day" | "absent")
                    }
                  >
                    <SelectTrigger id="att-status" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="present">Present</SelectItem>
                        <SelectItem value="half_day">Half Day</SelectItem>
                        <SelectItem value="absent">Absent</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="att-token">
                    Token / Shift Ref (optional)
                  </FieldLabel>
                  <Input
                    id="att-token"
                    placeholder="e.g. 6 inch Day Token"
                    value={attTokenRef}
                    onChange={(e) => setAttTokenRef(e.target.value)}
                  />
                </Field>
              </div>

              {!editingAttendanceId && (
                <Field>
                  <FieldLabel>
                    Select Labours ({selectedLabourIds.length} selected)
                  </FieldLabel>
                  <div className="flex flex-col gap-2">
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
                    <div className="flex flex-col divide-y rounded-md border">
                      {paginatedLaboursForPicker.map((l) => {
                        const checked = selectedLabourIds.includes(l.id)
                        const cid = `att-labour-${l.id}`
                        return (
                          <Label
                            key={l.id}
                            htmlFor={cid}
                            className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs font-normal hover:bg-muted/50"
                          >
                            <Checkbox
                              id={cid}
                              checked={checked}
                              onCheckedChange={(next) =>
                                setSelectedLabourIds((prev) =>
                                  next
                                    ? [...prev, l.id]
                                    : prev.filter((id) => id !== l.id)
                                )
                              }
                            />
                            <FlippableAvatar
                              size="sm"
                              image={l.image}
                              dicebearUrl={l.dicebearUrl}
                              seed={l.email || l.name}
                              name={l.name}
                              initials={getInitials(l.name)}
                            />
                            <span className="truncate">{l.name}</span>
                          </Label>
                        )
                      })}
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        Page {safeLabourPage} of {totalLabourPages}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          disabled={safeLabourPage <= 1}
                          onClick={() =>
                            setLabourPage((p) => Math.max(1, p - 1))
                          }
                        >
                          <ChevronLeftIcon />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          disabled={safeLabourPage >= totalLabourPages}
                          onClick={() =>
                            setLabourPage((p) =>
                              Math.min(totalLabourPages, p + 1)
                            )
                          }
                        >
                          <ChevronRightIcon />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Field>
              )}

              <Field>
                <FieldLabel htmlFor="att-notes">Notes (optional)</FieldLabel>
                <Input
                  id="att-notes"
                  value={attNotes}
                  onChange={(e) => setAttNotes(e.target.value)}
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
                onClick={() => setIsAttendanceOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? editingAttendanceId
                    ? "Updating..."
                    : "Saving..."
                  : editingAttendanceId
                    ? "Update"
                    : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Ledger Modal */}
      <Dialog
        open={isLedgerOpen}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setIsLedgerOpen(false)
        }}
      >
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingLedgerId
                ? "Edit Ledger Entry"
                : "Record Advance / Payout"}
            </DialogTitle>
            <DialogDescription>
              Log a cash advance or wage payout for an assigned labour.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleLedgerSubmit} className="flex flex-col gap-4">
            <FieldGroup>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="led-date">Date</FieldLabel>
                  <Input
                    id="led-date"
                    type="date"
                    value={ledgerDate}
                    onChange={(e) => setLedgerDate(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="led-type">Entry Type</FieldLabel>
                  <Select
                    items={[
                      { value: "advance", label: "Advance" },
                      { value: "payout", label: "Payout" },
                    ]}
                    value={ledgerType}
                    onValueChange={(v) =>
                      v && setLedgerType(v as "advance" | "payout")
                    }
                  >
                    <SelectTrigger id="led-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="advance">Advance</SelectItem>
                        <SelectItem value="payout">Payout</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              {!editingLedgerId && (
                <Field>
                  <FieldLabel htmlFor="led-labour">Labour</FieldLabel>
                  <Select
                    items={[
                      { value: null, label: "Select labour" },
                      ...labourSelectItems,
                    ]}
                    value={ledgerLabourId || null}
                    onValueChange={(v) => setLedgerLabourId(v ?? "")}
                  >
                    <SelectTrigger id="led-labour" className="w-full">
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
                <FieldLabel htmlFor="led-amount">Amount (₹)</FieldLabel>
                <Input
                  id="led-amount"
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="0.00"
                  value={ledgerAmount}
                  onChange={(e) => setLedgerAmount(e.target.value)}
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="led-notes">Notes (optional)</FieldLabel>
                <Input
                  id="led-notes"
                  value={ledgerNotes}
                  onChange={(e) => setLedgerNotes(e.target.value)}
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
                onClick={() => setIsLedgerOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? editingLedgerId
                    ? "Updating..."
                    : "Saving..."
                  : editingLedgerId
                    ? "Update"
                    : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deletingItem)}
        onOpenChange={(open) => !open && setDeletingItem(null)}
        title={`Delete ${deletingItem?.label ?? "entry"}?`}
        description="This record will be permanently removed. This action cannot be undone."
        isDeleting={isDeleting}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
