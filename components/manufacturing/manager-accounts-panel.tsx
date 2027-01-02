"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  IndianRupeeIcon,
  PlusIcon,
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
import { Field, FieldLabel } from "@/components/ui/field"
import { FlippableAvatar } from "@/components/ui/flippable-avatar"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { CardSkeleton, TableSkeleton } from "@/components/ui/skeleton-presets"
import { formatDisplayDate } from "@/lib/utils"

interface ManagerAccountRow {
  id: string
  name: string
  email: string
  phone: string | null
  image: string | null
  dicebearUrl: string | null
  isActive: boolean
  assignedLabourCount: number
  assignedLabourNames: string[]
  tokensEarned: number
  deliveriesEarned: number
  dayWagesEarned: number
  totalEarned: number
  totalAdvances: number
  totalPayouts: number
  totalPaid: number
  balanceDue: number
}

interface ManagerLedgerRow {
  id: string
  entryDate: string
  managerId: string
  managerName: string
  entryType: "advance" | "payout"
  amount: number
  notes: string | null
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
      .join("") || "LM"
  )
}

export function ManagerAccountsPanel({
  canWrite,
  showStats,
}: {
  canWrite: boolean
  showStats: boolean
}) {
  const [managers, setManagers] = React.useState<ManagerAccountRow[]>([])
  const [ledger, setLedger] = React.useState<ManagerLedgerRow[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [unwrap, setUnwrap] = React.useState<Record<string, boolean>>({})

  // Add / Edit Payment dialog state
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [entryDate, setEntryDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  )
  const [managerId, setManagerId] = React.useState("")
  const [entryType, setEntryType] = React.useState<"payout" | "advance">(
    "payout"
  )
  const [amount, setAmount] = React.useState("")
  const [notes, setNotes] = React.useState("")
  const [formError, setFormError] = React.useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  // Delete state
  const [deletingEntry, setDeletingEntry] =
    React.useState<ManagerLedgerRow | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  const loadAccounts = React.useCallback(async () => {
    try {
      const res = await fetch("/api/manufacturing/manager-accounts")
      const data = (await res.json()) as {
        managers?: ManagerAccountRow[]
        ledger?: ManagerLedgerRow[]
        error?: string
      }
      if (!res.ok) {
        setError(data.error ?? "Failed to load Labour Manager accounts.")
        return
      }
      setError(null)
      setManagers(data.managers ?? [])
      setLedger(data.ledger ?? [])
    } catch {
      setError("Network error while loading Labour Manager accounts.")
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    let cancelled = false
    async function init() {
      try {
        const res = await fetch("/api/manufacturing/manager-accounts")
        const data = (await res.json()) as {
          managers?: ManagerAccountRow[]
          ledger?: ManagerLedgerRow[]
          error?: string
        }
        if (cancelled) return
        if (!res.ok) {
          setError(data.error ?? "Failed to load Labour Manager accounts.")
          return
        }
        setManagers(data.managers ?? [])
        setLedger(data.ledger ?? [])
      } catch {
        if (!cancelled) {
          setError("Network error while loading Labour Manager accounts.")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    void init()
    return () => {
      cancelled = true
    }
  }, [])

  const stats = React.useMemo(() => {
    const totalEarned = managers.reduce((s, m) => s + m.totalEarned, 0)
    const totalPayouts = managers.reduce((s, m) => s + m.totalPayouts, 0)
    const totalAdvances = managers.reduce((s, m) => s + m.totalAdvances, 0)
    const totalPaid = totalPayouts + totalAdvances
    const balanceDue = managers.reduce((s, m) => s + m.balanceDue, 0)
    return {
      totalEarned,
      totalPayouts,
      totalAdvances,
      totalPaid,
      balanceDue,
    }
  }, [managers])

  function openAddPayment(presetManagerId?: string) {
    setEditingId(null)
    setEntryDate(new Date().toISOString().slice(0, 10))
    setManagerId(presetManagerId || managers[0]?.id || "")
    setEntryType("payout")
    setAmount("")
    setNotes("")
    setFormError(null)
    setDialogOpen(true)
  }

  function openEditPayment(row: ManagerLedgerRow) {
    setEditingId(row.id)
    setEntryDate(row.entryDate)
    setManagerId(row.managerId)
    setEntryType(row.entryType)
    setAmount(String(row.amount))
    setNotes(row.notes ?? "")
    setFormError(null)
    setDialogOpen(true)
  }

  async function handleSubmitPayment(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)

    const numericAmount = Number(amount)
    if (!entryDate || !managerId || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError("Please select a Labour Manager, date, and positive amount.")
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch("/api/manufacturing/manager-accounts", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          entryDate,
          managerId,
          entryType,
          amount: numericAmount,
          notes: notes.trim() || null,
        }),
      })
      const data = (await res.json()) as { error?: string }
      if (!res.ok) {
        setFormError(data.error ?? "Failed to save payment.")
        return
      }
      setDialogOpen(false)
      await loadAccounts()
    } catch {
      setFormError("Network error while saving payment.")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function confirmDeletePayment() {
    if (!deletingEntry) return
    setIsDeleting(true)
    try {
      const res = await fetch(
        `/api/manufacturing/manager-accounts?id=${encodeURIComponent(deletingEntry.id)}`,
        { method: "DELETE" }
      )
      if (res.ok) {
        setDeletingEntry(null)
        await loadAccounts()
      }
    } finally {
      setIsDeleting(false)
    }
  }

  async function handleBulkDelete(rows: ManagerLedgerRow[]) {
    await Promise.all(
      rows.map((r) =>
        fetch(
          `/api/manufacturing/manager-accounts?id=${encodeURIComponent(r.id)}`,
          { method: "DELETE" }
        )
      )
    )
    await loadAccounts()
  }

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Labour Manager Accounts</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {showStats &&
        (isLoading ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Total Earned (All Managers)</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() =>
                      setUnwrap((p) => ({ ...p, earned: !p.earned }))
                    }
                  >
                    {unwrap.earned ? (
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
                <CardTitle>{formatMoney(stats.totalEarned)}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrap.earned ? (
                  <div className="flex flex-col gap-1">
                    {managers.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between"
                      >
                        <span className="truncate pr-2">{m.name}</span>
                        <span className="font-mono font-medium text-foreground">
                          {formatMoney(m.totalEarned)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span>
                    Across {managers.length} manager(s) · Click Unwrap
                  </span>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Total Paid to Managers</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setUnwrap((p) => ({ ...p, paid: !p.paid }))}
                  >
                    {unwrap.paid ? (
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
                <CardTitle>{formatMoney(stats.totalPaid)}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrap.paid ? (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span>Payouts</span>
                      <span className="font-mono font-medium text-foreground">
                        {formatMoney(stats.totalPayouts)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Advances</span>
                      <span className="font-mono font-medium text-foreground">
                        {formatMoney(stats.totalAdvances)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <span>
                    {ledger.length} payment entry(s) · Click Unwrap
                  </span>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Net Balance Due</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() =>
                      setUnwrap((p) => ({ ...p, balance: !p.balance }))
                    }
                  >
                    {unwrap.balance ? (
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
                <CardTitle>{formatMoney(stats.balanceDue)}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrap.balance ? (
                  <div className="flex flex-col gap-1">
                    {managers.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between"
                      >
                        <span className="truncate pr-2">{m.name}</span>
                        <span className="font-mono font-medium text-foreground">
                          {formatMoney(m.balanceDue)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span>Earned minus direct manager payments · Click Unwrap</span>
                )}
              </CardContent>
            </Card>
          </div>
        ))}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle>Labour Manager Accounts</CardTitle>
            <CardDescription>
              Direct settlement balances for Labour Managers based on their
              assigned labours&apos; earnings.
            </CardDescription>
          </div>
          {canWrite && managers.length > 0 && (
            <Button
              type="button"
              size="sm"
              onClick={() => openAddPayment()}
            >
              <PlusIcon data-icon="inline-start" />
              Record Payment
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <TableSkeleton columns={5} rows={4} />
          ) : managers.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UsersIcon />
                </EmptyMedia>
                <EmptyTitle>No Labour Managers found</EmptyTitle>
                <EmptyDescription>
                  Create a Labour Manager account in Profiles &amp; Access.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <DataTable
              data={managers}
              getRowId={(m) => m.id}
              columns={[
                {
                  id: "manager",
                  header: "Labour Manager",
                  sortValue: (m) => m.name,
                  cell: (m) => (
                    <div className="flex items-center gap-2.5">
                      <FlippableAvatar
                        size="sm"
                        image={m.image}
                        dicebearUrl={m.dicebearUrl}
                        seed={m.email || m.name}
                        name={m.name}
                        initials={getInitials(m.name)}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium">{m.name}</span>
                          <Badge variant="secondary">
                            {m.assignedLabourCount} labours
                          </Badge>
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {m.phone || m.email}
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  id: "breakdown",
                  header: "Earnings Breakdown",
                  cell: (m) => (
                    <div className="flex flex-col text-xs text-muted-foreground">
                      <span>Tokens: {formatMoney(m.tokensEarned)}</span>
                      <span>Deliveries: {formatMoney(m.deliveriesEarned)}</span>
                      <span>Day-Wage: {formatMoney(m.dayWagesEarned)}</span>
                    </div>
                  ),
                },
                {
                  id: "earned",
                  header: "Total Earned",
                  sortValue: (m) => m.totalEarned,
                  className: "font-mono",
                  cell: (m) => formatMoney(m.totalEarned),
                },
                {
                  id: "paid",
                  header: "Total Paid",
                  sortValue: (m) => m.totalPaid,
                  className: "font-mono",
                  cell: (m) => (
                    <div>
                      <div>{formatMoney(m.totalPaid)}</div>
                      {m.totalAdvances > 0 && (
                        <div className="text-[11px] text-muted-foreground">
                          Adv: {formatMoney(m.totalAdvances)}
                        </div>
                      )}
                    </div>
                  ),
                },
                {
                  id: "balance",
                  header: "Balance Due",
                  sortValue: (m) => m.balanceDue,
                  className: "font-mono font-medium",
                  cell: (m) => (
                    <Badge
                      variant={m.balanceDue > 0 ? "warning" : "success"}
                      className="font-mono"
                    >
                      {formatMoney(m.balanceDue)}
                    </Badge>
                  ),
                },
              ]}
              getViewDetails={(m) => ({
                title: `${m.name} — Account Summary`,
                fields: [
                  { label: "Email", value: m.email },
                  { label: "Phone", value: m.phone || "—" },
                  {
                    label: "Assigned Labours",
                    value:
                      m.assignedLabourNames.length > 0
                        ? m.assignedLabourNames.join(", ")
                        : "None",
                  },
                  {
                    label: "Manufacturing Tokens",
                    value: formatMoney(m.tokensEarned),
                  },
                  {
                    label: "Deliveries",
                    value: formatMoney(m.deliveriesEarned),
                  },
                  {
                    label: "Day-Wage Works",
                    value: formatMoney(m.dayWagesEarned),
                  },
                  {
                    label: "Total Earned",
                    value: formatMoney(m.totalEarned),
                  },
                  { label: "Payouts", value: formatMoney(m.totalPayouts) },
                  { label: "Advances", value: formatMoney(m.totalAdvances) },
                  {
                    label: "Balance Due",
                    value: formatMoney(m.balanceDue),
                  },
                ],
              })}
              extraActions={
                canWrite
                  ? (m) => [
                      {
                        label: "Record Payment",
                        icon: <IndianRupeeIcon />,
                        onClick: () => openAddPayment(m.id),
                      },
                    ]
                  : undefined
              }
              exportFileName="atl-labour-manager-accounts"
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Manager Payout &amp; Advance Ledger</CardTitle>
          <CardDescription>
            Direct payments and advances paid to Labour Managers.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <TableSkeleton columns={5} rows={4} />
          ) : ledger.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <WalletIcon />
                </EmptyMedia>
                <EmptyTitle>No manager payments recorded</EmptyTitle>
                <EmptyDescription>
                  Use &ldquo;Record Payment&rdquo; to log a payout or advance to
                  a Labour Manager.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <DataTable
              data={ledger}
              getRowId={(r) => r.id}
              getDateValue={(r) => r.entryDate}
              columns={[
                {
                  id: "date",
                  header: "Date",
                  sortValue: (r) => r.entryDate,
                  cell: (r) => formatDisplayDate(r.entryDate),
                },
                {
                  id: "manager",
                  header: "Labour Manager",
                  sortValue: (r) => r.managerName,
                  cell: (r) => (
                    <span className="font-medium">{r.managerName}</span>
                  ),
                },
                {
                  id: "type",
                  header: "Type",
                  cell: (r) => (
                    <Badge
                      variant={
                        r.entryType === "payout" ? "success" : "warning"
                      }
                    >
                      {r.entryType === "payout" ? "Payout" : "Advance"}
                    </Badge>
                  ),
                },
                {
                  id: "amount",
                  header: "Amount",
                  sortValue: (r) => r.amount,
                  className: "font-mono",
                  cell: (r) => formatMoney(r.amount),
                },
                {
                  id: "notes",
                  header: "Notes",
                  cell: (r) => r.notes || "—",
                },
              ]}
              getViewDetails={(r) => ({
                title: `${r.managerName} (${formatDisplayDate(r.entryDate)})`,
                fields: [
                  { label: "Date", value: formatDisplayDate(r.entryDate) },
                  { label: "Labour Manager", value: r.managerName },
                  {
                    label: "Type",
                    value: r.entryType === "payout" ? "Payout" : "Advance",
                  },
                  { label: "Amount", value: formatMoney(r.amount) },
                  { label: "Notes", value: r.notes || "—" },
                ],
              })}
              onEdit={canWrite ? (r) => openEditPayment(r) : undefined}
              onDelete={canWrite ? (r) => setDeletingEntry(r) : undefined}
              onBulkDelete={canWrite ? handleBulkDelete : undefined}
              exportFileName="atl-manager-payment-ledger"
            />
          )}
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) {
            setDialogOpen(false)
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingId
                ? "Edit Manager Payment"
                : "Record Labour Manager Payment"}
            </DialogTitle>
            <DialogDescription>
              Log a direct payout or advance paid to a Labour Manager.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitPayment} className="flex flex-col gap-4">
            {formError && (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertTitle>Could not save payment</AlertTitle>
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <Field>
              <FieldLabel htmlFor="mgr-pay-date">Date</FieldLabel>
              <Input
                id="mgr-pay-date"
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="mgr-pay-manager">Labour Manager</FieldLabel>
              <Select
                value={managerId}
                onValueChange={(v) => setManagerId(v ?? "")}
                disabled={Boolean(editingId)}
              >
                <SelectTrigger id="mgr-pay-manager" className="w-full">
                  <SelectValue placeholder="Select Labour Manager">
                    {managers.find((m) => m.id === managerId)?.name ??
                      "Select Labour Manager"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {managers.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name} ({formatMoney(m.balanceDue)} due)
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor="mgr-pay-type">Payment Type</FieldLabel>
              <Select
                value={entryType}
                onValueChange={(v) =>
                  setEntryType(v === "advance" ? "advance" : "payout")
                }
              >
                <SelectTrigger id="mgr-pay-type" className="w-full">
                  <SelectValue>
                    {entryType === "advance" ? "Advance" : "Payout"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="payout">Payout</SelectItem>
                    <SelectItem value="advance">Advance</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor="mgr-pay-amount">Amount (₹)</FieldLabel>
              <Input
                id="mgr-pay-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="mgr-pay-notes">Notes (optional)</FieldLabel>
              <Input
                id="mgr-pay-notes"
                placeholder="Payment mode, reference, or remarks"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? "Saving..."
                  : editingId
                    ? "Update Payment"
                    : "Save Payment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deletingEntry)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingEntry(null)
        }}
        title="Delete Manager Payment?"
        description={
          deletingEntry
            ? `Delete ${deletingEntry.entryType} of ${formatMoney(deletingEntry.amount)} for ${deletingEntry.managerName}?`
            : ""
        }
        isDeleting={isDeleting}
        onConfirm={confirmDeletePayment}
      />
    </div>
  )
}
