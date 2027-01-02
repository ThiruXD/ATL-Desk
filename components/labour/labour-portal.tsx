"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import {
  AlertCircleIcon,
  DownloadIcon,
  FactoryIcon,
  IndianRupeeIcon,
  SparklesIcon,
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
import { DataTable } from "@/components/ui/data-table"
import { DiceBearAvatarDialog } from "@/components/ui/dicebear-avatar-dialog"
import { FlippableAvatar } from "@/components/ui/flippable-avatar"
import { CardSkeleton, TableSkeleton } from "@/components/ui/skeleton-presets"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { downloadProfileImage, isDiceBearUrl } from "@/lib/avatar"
import { formatDisplayDate } from "@/lib/utils"

interface LabourProfile {
  id: string
  name: string
  email: string
  phone: string | null
  address: string | null
  image: string | null
  dicebearUrl: string | null
  joinedDate: string | null
  aadharNumber: string | null
  labourManagerName: string | null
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
  const [dayWages, setDayWages] = React.useState<OwnWorkRow[]>([])
  const [tokens, setTokens] = React.useState<OwnTokenRow[]>([])
  const [ledger, setLedger] = React.useState<OwnLedgerRow[]>([])
  const [summary, setSummary] = React.useState<LabourSummary | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [avatarDialogOpen, setAvatarDialogOpen] = React.useState(false)
  const [isSavingAvatar, setIsSavingAvatar] = React.useState(false)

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
            <CardContent className="flex flex-col items-center gap-6 pt-8 pb-6 text-center md:flex-row md:items-center md:justify-between md:py-6 md:text-left">
              <div className="flex flex-col items-center gap-5 md:flex-row md:items-center md:gap-6">
                <FlippableAvatar
                  size="2xl"
                  className="rounded-full ring-2 ring-border ring-offset-2 ring-offset-background"
                  image={profile.image}
                  dicebearUrl={profile.dicebearUrl}
                  seed={profile.email || profile.name}
                  name={profile.name}
                  initials={getInitials(profile.name)}
                />

                <div className="flex flex-col items-center gap-3 md:items-start">
                  <div className="flex flex-col items-center gap-1.5 md:items-start">
                    <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                      <h2 className="text-xl font-semibold tracking-tight">
                        {profile.name}
                      </h2>
                      <Badge variant="info">Labour</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {profile.email}
                      {profile.phone ? ` · ${profile.phone}` : ""}
                    </p>
                  </div>

                  {(!labourIdParam ||
                    Boolean(
                      profile.image?.trim() && !isDiceBearUrl(profile.image)
                    )) && (
                    <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                      {!labourIdParam && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setAvatarDialogOpen(true)}
                        >
                          <SparklesIcon data-icon="inline-start" />
                          Edit DiceBear Avatar
                        </Button>
                      )}
                      {profile.image?.trim() &&
                        !isDiceBearUrl(profile.image) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            void downloadProfileImage(
                              profile.image!,
                              profile.name
                            )
                          }
                        >
                          <DownloadIcon data-icon="inline-start" />
                          Download Photo
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid w-full max-w-lg grid-cols-2 gap-4 border-t pt-4 text-xs sm:grid-cols-4 md:w-auto md:max-w-none md:gap-6 md:border-t-0 md:border-l md:pt-0 md:pl-8">
                <div>
                  <div className="text-muted-foreground">Joined Date</div>
                  <div className="mt-0.5 font-medium">
                    {formatDisplayDate(profile.joinedDate)}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">Aadhar</div>
                  <div className="mt-0.5 font-mono font-medium">
                    {profile.aadharNumber ?? "—"}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">Labour Manager</div>
                  <div className="mt-0.5 font-medium">
                    {profile.labourManagerName ?? "—"}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">Address</div>
                  <div className="mt-0.5 font-medium">
                    {profile.address ?? "—"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )
      )}

      {profile && !labourIdParam && (
        <DiceBearAvatarDialog
          open={avatarDialogOpen}
          onOpenChange={setAvatarDialogOpen}
          name={profile.name}
          seed={profile.email || profile.name}
          image={profile.image}
          dicebearUrl={profile.dicebearUrl ?? ""}
          isSaving={isSavingAvatar}
          onSave={async (newUrl) => {
            setIsSavingAvatar(true)
            try {
              const res = await fetch("/api/profiles/avatar", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ dicebearUrl: newUrl }),
              })
              if (res.ok) {
                setProfile((prev) =>
                  prev ? { ...prev, dicebearUrl: newUrl } : prev
                )
                setAvatarDialogOpen(false)
              }
            } finally {
              setIsSavingAvatar(false)
            }
          }}
        />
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

      <Tabs defaultValue="works" className="flex flex-col gap-4">
        <TabsList className="grid h-auto w-full grid-cols-2 sm:inline-flex sm:h-8 sm:w-fit">
          <TabsTrigger value="works" className="min-w-0 px-2 py-1.5 sm:px-3">
            <span className="truncate">Day-Wage &amp; Tokens</span>
          </TabsTrigger>
          <TabsTrigger value="ledger" className="min-w-0 px-2 py-1.5 sm:px-3">
            <span className="truncate">Payout &amp; Advance</span>
          </TabsTrigger>
        </TabsList>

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
