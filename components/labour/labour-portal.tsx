"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import {
  AlertCircleIcon,
  CalendarCheckIcon,
  FactoryIcon,
  IndianRupeeIcon,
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
import { FlippableAvatar } from "@/components/ui/flippable-avatar"
import { CardSkeleton, TableSkeleton } from "@/components/ui/skeleton-presets"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatDisplayDate } from "@/lib/utils"

interface LabourProfile {
  id: string
  name: string
  email: string
  phone: string | null
  image: string | null
  dicebearUrl: string | null
  joinedDate: string | null
  aadharNumber: string | null
  labourManagerName: string | null
}

interface OwnAttendanceRow {
  id: string
  attendanceDate: string
  shift: string
  status: "present" | "half_day" | "absent"
  tokenRef: string | null
  notes: string | null
}

interface OwnWorkRow {
  id: string
  workDate: string
  project: string | null
  labourRole: string
  ownShare: number
  notes: string | null
}

interface OwnTokenRow {
  id: string
  workDate: string
  shift: string
  brickType: string
  quantity: number
  ownShare: number
}

interface OwnLedgerRow {
  id: string
  entryDate: string
  entryType: "advance" | "payout"
  amount: number
  notes: string | null
}

interface LabourSummary {
  totalPresentDays: number
  totalHalfDays: number
  totalEarned: number
  totalAdvances: number
  totalPayouts: number
  balanceDue: number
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

export function LabourPortal() {
  const searchParams = useSearchParams()
  const labourIdParam = searchParams.get("labourId")

  const [profile, setProfile] = React.useState<LabourProfile | null>(null)
  const [attendance, setAttendance] = React.useState<OwnAttendanceRow[]>([])
  const [dayWages, setDayWages] = React.useState<OwnWorkRow[]>([])
  const [tokens, setTokens] = React.useState<OwnTokenRow[]>([])
  const [ledger, setLedger] = React.useState<OwnLedgerRow[]>([])
  const [summary, setSummary] = React.useState<LabourSummary | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const query = labourIdParam
          ? `/api/labour-portal?scope=labour&labourId=${encodeURIComponent(labourIdParam)}&limit=25`
          : "/api/labour-portal?scope=labour&limit=25"
        const res = await fetch(query)
        const data = (await res.json()) as {
          profile?: LabourProfile
          attendance?: OwnAttendanceRow[]
          dayWages?: OwnWorkRow[]
          tokens?: OwnTokenRow[]
          ledger?: OwnLedgerRow[]
          summary?: LabourSummary
          error?: string
        }
        if (cancelled) return
        if (!res.ok) {
          setError(data.error ?? "Could not load Labour Portal.")
          return
        }
        setProfile(data.profile ?? null)
        setAttendance(data.attendance ?? [])
        setDayWages(data.dayWages ?? [])
        setTokens(data.tokens ?? [])
        setLedger(data.ledger ?? [])
        setSummary(data.summary ?? null)
      } catch {
        if (!cancelled) setError("Network error while loading Labour Portal.")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [labourIdParam])

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Labour Portal</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <CardSkeleton lines={2} />
      ) : (
        profile && (
          <Card>
            <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <FlippableAvatar
                  size="lg"
                  image={profile.image}
                  dicebearUrl={profile.dicebearUrl}
                  seed={profile.email || profile.name}
                  name={profile.name}
                  initials={getInitials(profile.name)}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-semibold">
                      {profile.name}
                    </h2>
                    <Badge variant="info">Labour</Badge>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {profile.phone || profile.email}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs sm:flex sm:items-center sm:gap-6">
                <div>
                  <div className="text-muted-foreground">Joined Date</div>
                  <div className="font-medium">
                    {formatDisplayDate(profile.joinedDate)}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">Aadhar</div>
                  <div className="font-mono font-medium">
                    {profile.aadharNumber ?? "—"}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">Labour Manager</div>
                  <div className="font-medium">
                    {profile.labourManagerName ?? "—"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-4">
          <CardSkeleton lines={1} />
          <CardSkeleton lines={1} />
          <CardSkeleton lines={1} />
          <CardSkeleton lines={1} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-4">
          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Attendance</span>
                <CalendarCheckIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{summary?.totalPresentDays ?? 0} Days</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {summary?.totalHalfDays ?? 0} half-day(s) logged
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Total Earned</span>
                <IndianRupeeIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{formatMoney(summary?.totalEarned ?? 0)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Day-wage + brick token share
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Advances &amp; Payouts</span>
                <WalletIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>
                {formatMoney(
                  (summary?.totalAdvances ?? 0) + (summary?.totalPayouts ?? 0)
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Advances: {formatMoney(summary?.totalAdvances ?? 0)}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Balance Due</span>
                <FactoryIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{formatMoney(summary?.balanceDue ?? 0)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Net payable balance
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="attendance" className="flex flex-col gap-4">
        <TabsList className="grid h-auto w-full grid-cols-3 sm:inline-flex sm:h-8 sm:w-fit">
          <TabsTrigger value="attendance" className="min-w-0 px-2 py-1.5 sm:px-3">
            <span className="truncate">Attendance</span>
          </TabsTrigger>
          <TabsTrigger value="works" className="min-w-0 px-2 py-1.5 sm:px-3">
            <span className="truncate">Day-Wage &amp; Tokens</span>
          </TabsTrigger>
          <TabsTrigger value="ledger" className="min-w-0 px-2 py-1.5 sm:px-3">
            <span className="truncate">Payout &amp; Advance</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="attendance">
          <Card>
            <CardHeader>
              <CardTitle>My Attendance</CardTitle>
              <CardDescription>
                Daily shift attendance marked by your Labour Manager.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={4} rows={4} />
              ) : (
                <DataTable
                  data={attendance}
                  getRowId={(a) => a.id}
                  getDateValue={(a) => a.attendanceDate}
                  columns={[
                    {
                      id: "date",
                      header: "Date",
                      sortValue: (a) => a.attendanceDate,
                      cell: (a) => formatDisplayDate(a.attendanceDate),
                    },
                    {
                      id: "shift",
                      header: "Shift",
                      cell: (a) => (
                        <Badge variant={a.shift === "Night" ? "info" : "warning"}>
                          {a.shift}
                        </Badge>
                      ),
                    },
                    {
                      id: "status",
                      header: "Status",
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
                      header: "Token Ref",
                      cell: (a) => a.tokenRef || "—",
                    },
                  ]}
                  exportFileName="atl-my-attendance"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="works">
          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Assigned Day-Wage Works</CardTitle>
                <CardDescription>
                  Your daily wage entries and project assignments.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <TableSkeleton columns={4} rows={4} />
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
                        id: "share",
                        header: "Your Share",
                        sortValue: (w) => w.ownShare,
                        className: "font-mono",
                        cell: (w) => formatMoney(w.ownShare),
                      },
                    ]}
                    exportFileName="atl-my-day-wages"
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Manufacturing Token Shares</CardTitle>
                <CardDescription>
                  Brick manufacturing tokens you participated in.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <TableSkeleton columns={4} rows={4} />
                ) : (
                  <DataTable
                    data={tokens}
                    getRowId={(t) => t.id}
                    getDateValue={(t) => t.workDate}
                    columns={[
                      {
                        id: "date",
                        header: "Date",
                        sortValue: (t) => t.workDate,
                        cell: (t) => (
                          <div>
                            <div>{formatDisplayDate(t.workDate)}</div>
                            <Badge
                              variant={t.shift === "Night" ? "info" : "warning"}
                              className="mt-1"
                            >
                              {t.shift}
                            </Badge>
                          </div>
                        ),
                      },
                      {
                        id: "brick",
                        header: "Brick Type",
                        cell: (t) => t.brickType,
                      },
                      {
                        id: "qty",
                        header: "Token Bricks",
                        className: "font-mono",
                        cell: (t) => `${t.quantity.toLocaleString()} pcs`,
                      },
                      {
                        id: "share",
                        header: "Your Share",
                        sortValue: (t) => t.ownShare,
                        className: "font-mono",
                        cell: (t) => formatMoney(t.ownShare),
                      },
                    ]}
                    exportFileName="atl-my-tokens"
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="ledger">
          <Card>
            <CardHeader>
              <CardTitle>Payout &amp; Advance Ledger</CardTitle>
              <CardDescription>
                Your recorded advances and wage payouts.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={4} rows={4} />
              ) : (
                <DataTable
                  data={ledger}
                  getRowId={(l) => l.id}
                  getDateValue={(l) => l.entryDate}
                  columns={[
                    {
                      id: "date",
                      header: "Date",
                      sortValue: (l) => l.entryDate,
                      cell: (l) => formatDisplayDate(l.entryDate),
                    },
                    {
                      id: "type",
                      header: "Type",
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
                    {
                      id: "notes",
                      header: "Notes",
                      cell: (l) => l.notes || "—",
                    },
                  ]}
                  exportFileName="atl-my-ledger"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
