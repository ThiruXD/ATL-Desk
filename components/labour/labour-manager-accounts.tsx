"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  CalendarClockIcon,
  FactoryIcon,
  IndianRupeeIcon,
  TruckIcon,
  WalletIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DataTable } from "@/components/ui/data-table"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { CardSkeleton, TableSkeleton } from "@/components/ui/skeleton-presets"
import { formatDisplayDate } from "@/lib/utils"

interface OwnManagerAccount {
  id: string
  name: string
  assignedLabourCount: number
  tokensEarned: number
  deliveriesEarned: number
  dayWagesEarned: number
  totalEarned: number
  totalCash: number
  totalUpi: number
  totalPaid: number
  balanceDue: number
}

interface OwnLedgerRow {
  id: string
  entryDate: string
  managerId: string
  managerName: string
  entryType: "cash" | "upi" | "advance" | "payout"
  amount: number
  notes: string | null
}

function formatMoney(value: number) {
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function LabourManagerAccounts() {
  const [account, setAccount] = React.useState<OwnManagerAccount | null>(null)
  const [ledger, setLedger] = React.useState<OwnLedgerRow[]>([])
  const [selectedLedger, setSelectedLedger] = React.useState<
    readonly OwnLedgerRow[]
  >([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const res = await fetch("/api/manufacturing/manager-accounts")
        const data = (await res.json()) as {
          managers?: OwnManagerAccount[]
          ledger?: OwnLedgerRow[]
          error?: string
        }
        if (cancelled) return
        if (!res.ok) {
          setError(data.error ?? "Could not load your account summary.")
          return
        }
        setAccount(data.managers?.[0] ?? null)
        setLedger(data.ledger ?? [])
      } catch {
        if (!cancelled) {
          setError("Network error while loading your account summary.")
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

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>My Accounts</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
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
                <span>Total Earned</span>
                <IndianRupeeIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{formatMoney(account?.totalEarned ?? 0)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              From {account?.assignedLabourCount ?? 0} assigned labour(s)
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Total Paid</span>
                <WalletIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{formatMoney(account?.totalPaid ?? 0)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Cash: {formatMoney(account?.totalCash ?? 0)} · UPI:{" "}
              {formatMoney(account?.totalUpi ?? 0)}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Balance Due</span>
                <Badge
                  variant={
                    (account?.balanceDue ?? 0) > 0 ? "warning" : "success"
                  }
                >
                  {(account?.balanceDue ?? 0) > 0 ? "Pending" : "Settled"}
                </Badge>
              </CardDescription>
              <CardTitle>{formatMoney(account?.balanceDue ?? 0)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Total Earned minus Total Paid
            </CardContent>
          </Card>
        </div>
      )}

      {isLoading ? (
        <CardSkeleton lines={3} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Earnings Breakdown</CardTitle>
            <CardDescription>
              Breakdown of earnings generated by your assigned labours across
              Manufacturing Tokens, Deliveries, and Day-Wage Works.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-lg border p-3.5">
                <div className="flex items-center gap-2.5 text-sm">
                  <FactoryIcon className="size-4 text-muted-foreground" />
                  <span>Manufacturing Tokens</span>
                </div>
                <span className="font-mono text-sm font-semibold">
                  {formatMoney(account?.tokensEarned ?? 0)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3.5">
                <div className="flex items-center gap-2.5 text-sm">
                  <TruckIcon className="size-4 text-muted-foreground" />
                  <span>Deliveries</span>
                </div>
                <span className="font-mono text-sm font-semibold">
                  {formatMoney(account?.deliveriesEarned ?? 0)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3.5">
                <div className="flex items-center gap-2.5 text-sm">
                  <CalendarClockIcon className="size-4 text-muted-foreground" />
                  <span>Day-Wage Works</span>
                </div>
                <span className="font-mono text-sm font-semibold">
                  {formatMoney(account?.dayWagesEarned ?? 0)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Payout &amp; Advance History</CardTitle>
            <CardDescription>
              Direct payments received from ATL Enterprises.
            </CardDescription>
          </div>
          {selectedLedger.length > 0 && (
            <Badge variant="info" className="w-fit font-mono text-xs">
              {selectedLedger.length} selected · Sum:{" "}
              {formatMoney(
                selectedLedger.reduce((sum, r) => sum + r.amount, 0)
              )}
            </Badge>
          )}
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
                <EmptyTitle>No payments recorded yet</EmptyTitle>
                <EmptyDescription>
                  Payouts and advances recorded for you will appear here.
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
                  id: "type",
                  header: "Type",
                  cell: (r) => (
                    <Badge
                      variant={r.entryType === "upi" ? "info" : "success"}
                    >
                      {r.entryType === "upi" ? "UPI" : "Cash"}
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
                title: `${r.entryType === "upi" ? "UPI" : "Cash"} (${formatDisplayDate(r.entryDate)})`,
                fields: [
                  { label: "Date", value: formatDisplayDate(r.entryDate) },
                  {
                    label: "Type",
                    value: r.entryType === "upi" ? "UPI" : "Cash",
                  },
                  { label: "Amount", value: formatMoney(r.amount) },
                  { label: "Notes", value: r.notes || "—" },
                ],
              })}
              onSelectedRowsChange={setSelectedLedger}
              exportFileName="atl-my-manager-accounts"
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
