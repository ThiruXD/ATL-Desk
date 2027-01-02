"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import {
  AlertCircleIcon,
  CalendarClockIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  FactoryIcon,
  SparklesIcon,
  TruckIcon,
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
  workerName: string
  project: string | null
  labourRole: string
  ratePerDay: number
  totalAmount: number
  labourCount: number
  ownShare: number
  notes: string | null
}

interface OwnTokenRow {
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
  labourCount: number
  ownShare: number
}

interface OwnDeliveryRow {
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
  labourCount: number
  ownShare: number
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

type LabourTab = "tokens" | "deliveries" | "day_wages"

export function LabourPortal() {
  const searchParams = useSearchParams()
  const labourIdParam = searchParams.get("labourId")

  const [activeTab, setActiveTab] = React.useState<LabourTab>("tokens")
  const [showStats, setShowStats] = React.useState(false)
  const [unwrapBreakdown, setUnwrapBreakdown] = React.useState<
    Record<string, boolean>
  >({})

  const [profile, setProfile] = React.useState<LabourProfile | null>(null)
  const [dayWages, setDayWages] = React.useState<OwnWorkRow[]>([])
  const [tokens, setTokens] = React.useState<OwnTokenRow[]>([])
  const [deliveries, setDeliveries] = React.useState<OwnDeliveryRow[]>([])
  const [filteredTokens, setFilteredTokens] = React.useState<
    readonly OwnTokenRow[] | null
  >(null)
  const [filteredDeliveries, setFilteredDeliveries] = React.useState<
    readonly OwnDeliveryRow[] | null
  >(null)
  const [filteredDayWages, setFilteredDayWages] = React.useState<
    readonly OwnWorkRow[] | null
  >(null)
  const [selectedTokens, setSelectedTokens] = React.useState<
    readonly OwnTokenRow[]
  >([])
  const [selectedDeliveries, setSelectedDeliveries] = React.useState<
    readonly OwnDeliveryRow[]
  >([])
  const [selectedDayWages, setSelectedDayWages] = React.useState<
    readonly OwnWorkRow[]
  >([])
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
          deliveries?: OwnDeliveryRow[]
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
        setDeliveries(data.deliveries ?? [])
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

  function toggleUnwrap(key: string) {
    setUnwrapBreakdown((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const activeTokens =
    selectedTokens.length > 0 ? selectedTokens : (filteredTokens ?? tokens)
  const activeDeliveries =
    selectedDeliveries.length > 0
      ? selectedDeliveries
      : (filteredDeliveries ?? deliveries)
  const activeDayWages =
    selectedDayWages.length > 0
      ? selectedDayWages
      : (filteredDayWages ?? dayWages)

  const overallStats = React.useMemo(() => {
    const tokenDates = new Set<string>()
    const deliveryDates = new Set<string>()
    const dayWageDates = new Set<string>()
    const allDates = new Set<string>()

    let tokensEarned = 0
    for (const t of activeTokens) {
      tokenDates.add(t.workDate)
      allDates.add(t.workDate)
      tokensEarned += t.ownShare
    }

    let deliveriesEarned = 0
    for (const d of activeDeliveries) {
      deliveryDates.add(d.deliveryDate)
      allDates.add(d.deliveryDate)
      deliveriesEarned += d.ownShare
    }

    let dayWagesEarned = 0
    for (const w of activeDayWages) {
      dayWageDates.add(w.workDate)
      allDates.add(w.workDate)
      dayWagesEarned += w.ownShare
    }

    const totalEarned = tokensEarned + deliveriesEarned + dayWagesEarned
    const activeDays = allDates.size
    const avgPerDay = activeDays > 0 ? totalEarned / activeDays : 0

    return {
      totalEarned,
      activeDays,
      avgPerDay,
      tokenDays: tokenDates.size,
      deliveryDays: deliveryDates.size,
      dayWageDays: dayWageDates.size,
      tokensEarned,
      deliveriesEarned,
      dayWagesEarned,
    }
  }, [activeTokens, activeDeliveries, activeDayWages])

  const sectionStats = React.useMemo(() => {
    if (activeTab === "tokens") {
      const totalShare = activeTokens.reduce((s, t) => s + t.ownShare, 0)
      const totalBricks = activeTokens.reduce((s, t) => s + t.quantity, 0)
      const dates = new Set(activeTokens.map((t) => t.workDate))
      const byCategory = new Map<string, { share: number; count: number; qty: number }>()
      for (const t of activeTokens) {
        const cur = byCategory.get(t.brickType) ?? { share: 0, count: 0, qty: 0 }
        cur.share += t.ownShare
        cur.count += 1
        cur.qty += t.quantity
        byCategory.set(t.brickType, cur)
      }
      const activeDays = dates.size
      return {
        shareLabel: "Token Earnings (By Brick Type)",
        bricksLabel: "Bricks Manufactured",
        totalShare,
        totalBricks,
        activeDays,
        avgPerDay: activeDays > 0 ? totalShare / activeDays : 0,
        entryCount: activeTokens.length,
        secondaryText: `${totalBricks.toLocaleString("en-IN")} pcs`,
        breakdown: Array.from(byCategory.entries()).sort((a, b) => b[1].share - a[1].share),
      }
    }

    if (activeTab === "deliveries") {
      const totalShare = activeDeliveries.reduce((s, d) => s + d.ownShare, 0)
      const totalBricks = activeDeliveries.reduce((s, d) => s + d.quantity, 0)
      const dates = new Set(activeDeliveries.map((d) => d.deliveryDate))
      const byCategory = new Map<string, { share: number; count: number; qty: number }>()
      for (const d of activeDeliveries) {
        const key = d.deliveryWork
          ? `${d.brickType} (${d.deliveryWork})`
          : d.brickType
        const cur = byCategory.get(key) ?? { share: 0, count: 0, qty: 0 }
        cur.share += d.ownShare
        cur.count += 1
        cur.qty += d.quantity
        byCategory.set(key, cur)
      }
      const activeDays = dates.size
      return {
        shareLabel: "Delivery Earnings (By Brick & Work)",
        bricksLabel: "Bricks Delivered",
        totalShare,
        totalBricks,
        activeDays,
        avgPerDay: activeDays > 0 ? totalShare / activeDays : 0,
        entryCount: activeDeliveries.length,
        secondaryText: `${totalBricks.toLocaleString("en-IN")} pcs`,
        breakdown: Array.from(byCategory.entries()).sort((a, b) => b[1].share - a[1].share),
      }
    }

    const totalShare = activeDayWages.reduce((s, w) => s + w.ownShare, 0)
    const dates = new Set(activeDayWages.map((w) => w.workDate))
    const byCategory = new Map<string, { share: number; count: number; qty: number }>()
    for (const w of activeDayWages) {
      const cur = byCategory.get(w.labourRole) ?? { share: 0, count: 0, qty: 0 }
      cur.share += w.ownShare
      cur.count += 1
      byCategory.set(w.labourRole, cur)
    }
    const activeDays = dates.size
    return {
      shareLabel: "Day-Wage Earnings (By Role)",
      bricksLabel: null,
      totalShare,
      totalBricks: 0,
      activeDays,
      avgPerDay: activeDays > 0 ? totalShare / activeDays : 0,
      entryCount: activeDayWages.length,
      secondaryText: `${activeDayWages.length} work shift(s)`,
      breakdown: Array.from(byCategory.entries()).sort((a, b) => b[1].share - a[1].share),
    }
  }, [activeTab, activeTokens, activeDeliveries, activeDayWages])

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
            ((activeTab === "tokens" && selectedTokens.length > 0) ||
              (activeTab === "deliveries" && selectedDeliveries.length > 0) ||
              (activeTab === "day_wages" && selectedDayWages.length > 0)) && (
              <Badge variant="info">
                {activeTab === "tokens"
                  ? selectedTokens.length
                  : activeTab === "deliveries"
                    ? selectedDeliveries.length
                    : selectedDayWages.length}{" "}
                selected
              </Badge>
            )}
        </div>
      </div>

      {showStats &&
        (isLoading ? (
          <div
            className={
              activeTab === "day_wages"
                ? "grid gap-4 sm:grid-cols-3"
                : "grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            }
          >
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
            {activeTab !== "day_wages" && <CardSkeleton lines={2} />}
          </div>
        ) : (
          <div
            className={
              activeTab === "day_wages"
                ? "grid gap-4 sm:grid-cols-3"
                : "grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            }
          >
            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>{sectionStats.shareLabel}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleUnwrap("earnings")}
                  >
                    {unwrapBreakdown.earnings ? (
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
                <CardTitle>{formatMoney(sectionStats.totalShare)}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrapBreakdown.earnings ? (
                  sectionStats.breakdown.length === 0 ? (
                    <span>No earnings recorded in this section.</span>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {sectionStats.breakdown.map(([label, stat]) => (
                        <div
                          key={label}
                          className="flex items-center justify-between"
                        >
                          <span className="truncate pr-2">{label}</span>
                          <span className="font-mono font-medium text-foreground">
                            {formatMoney(stat.share)} ({stat.count})
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <span>
                    {sectionStats.entryCount} entry(s) · {sectionStats.secondaryText} · Click Unwrap
                  </span>
                )}
              </CardContent>
            </Card>

            {sectionStats.bricksLabel && (
              <Card>
                <CardHeader>
                  <CardDescription className="flex items-center justify-between">
                    <span>{sectionStats.bricksLabel}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => toggleUnwrap("bricks")}
                    >
                      {unwrapBreakdown.bricks ? (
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
                    {sectionStats.totalBricks.toLocaleString("en-IN")} pcs
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {unwrapBreakdown.bricks ? (
                    sectionStats.breakdown.length === 0 ? (
                      <span>No bricks logged in this section.</span>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {sectionStats.breakdown.map(([label, stat]) => (
                          <div
                            key={label}
                            className="flex items-center justify-between"
                          >
                            <span className="truncate pr-2">{label}</span>
                            <span className="font-mono font-medium text-foreground">
                              {stat.qty.toLocaleString("en-IN")} pcs
                            </span>
                          </div>
                        ))}
                      </div>
                    )
                  ) : (
                    <span>
                      Across {sectionStats.breakdown.length} type(s) · Click
                      Unwrap
                    </span>
                  )}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Total Active Days</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleUnwrap("active_days")}
                  >
                    {unwrapBreakdown.active_days ? (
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
                <CardTitle>{overallStats.activeDays} Days</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrapBreakdown.active_days ? (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span>Manufacturing Tokens</span>
                      <span className="font-mono font-medium text-foreground">
                        {overallStats.tokenDays} day(s)
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Deliveries</span>
                      <span className="font-mono font-medium text-foreground">
                        {overallStats.deliveryDays} day(s)
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Day-Wage Works</span>
                      <span className="font-mono font-medium text-foreground">
                        {overallStats.dayWageDays} day(s)
                      </span>
                    </div>
                  </div>
                ) : (
                  <span>
                    Across Tokens, Deliveries &amp; Day-Wage · Click Unwrap
                  </span>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  <span>Average Earned / Day</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleUnwrap("avg_per_day")}
                  >
                    {unwrapBreakdown.avg_per_day ? (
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
                <CardTitle>{formatMoney(overallStats.avgPerDay)}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {unwrapBreakdown.avg_per_day ? (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span>Manufacturing Tokens</span>
                      <span className="font-mono font-medium text-foreground">
                        {formatMoney(overallStats.tokensEarned)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Deliveries</span>
                      <span className="font-mono font-medium text-foreground">
                        {formatMoney(overallStats.deliveriesEarned)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Day-Wage Works</span>
                      <span className="font-mono font-medium text-foreground">
                        {formatMoney(overallStats.dayWagesEarned)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t pt-1">
                      <span>Total Earned (All 3)</span>
                      <span className="font-mono font-medium text-foreground">
                        {formatMoney(overallStats.totalEarned)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <span>
                    Total: {formatMoney(overallStats.totalEarned)} /{" "}
                    {overallStats.activeDays} day(s) · Click Unwrap
                  </span>
                )}
              </CardContent>
            </Card>
          </div>
        ))}

      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as LabourTab)}
        className="flex flex-col gap-4"
      >
        <TabsList className="grid h-auto w-full grid-cols-3 sm:inline-flex sm:h-8 sm:w-fit">
          <TabsTrigger value="tokens" className="min-w-0 px-2 py-1.5 sm:px-3">
            <FactoryIcon className="hidden sm:block" />
            <span className="truncate">Manufacturing Tokens</span>
          </TabsTrigger>
          <TabsTrigger value="deliveries" className="min-w-0 px-2 py-1.5 sm:px-3">
            <TruckIcon className="hidden sm:block" />
            <span className="truncate">Deliveries</span>
          </TabsTrigger>
          <TabsTrigger value="day_wages" className="min-w-0 px-2 py-1.5 sm:px-3">
            <CalendarClockIcon className="hidden sm:block" />
            <span className="truncate">Day-Wage Works</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tokens">
          <Card>
            <CardHeader>
              <CardTitle>Manufacturing Tokens</CardTitle>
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
                      header: "Bricks",
                      sortValue: (t) => t.quantity,
                      className: "font-mono",
                      cell: (t) => `${t.quantity.toLocaleString("en-IN")} pcs`,
                    },
                    {
                      id: "cement",
                      header: "Cement",
                      sortValue: (t) => t.cementBagsUsed,
                      className: "font-mono",
                      cell: (t) => `${t.cementBagsUsed} bags`,
                    },
                    {
                      id: "labours",
                      header: "Labours",
                      cell: (t) => (
                        <span className="line-clamp-2 max-w-[200px] text-xs text-muted-foreground">
                          {t.labours || "—"}
                        </span>
                      ),
                    },
                    {
                      id: "total",
                      header: "Total Token",
                      sortValue: (t) => t.totalAmount,
                      className: "font-mono",
                      cell: (t) => (
                        <div>
                          <div>{formatMoney(t.totalAmount)}</div>
                          <div className="text-xs text-muted-foreground">
                            @ ₹{t.ratePerBrick}/pc
                          </div>
                        </div>
                      ),
                    },
                    {
                      id: "share",
                      header: "Your Share",
                      sortValue: (t) => t.ownShare,
                      className: "font-mono font-medium",
                      cell: (t) => (
                        <div>
                          <div>{formatMoney(t.ownShare)}</div>
                          <div className="text-[11px] font-normal text-muted-foreground">
                            ÷ {t.labourCount}{" "}
                            {t.labourCount === 1 ? "labour" : "labours"}
                          </div>
                        </div>
                      ),
                    },
                  ]}
                  getViewDetails={(t) => ({
                    title: `${t.brickType} Token (${formatDisplayDate(t.workDate)})`,
                    fields: [
                      { label: "Date", value: formatDisplayDate(t.workDate) },
                      { label: "Shift", value: t.shift },
                      { label: "Brick Type", value: t.brickType },
                      {
                        label: "Quantity",
                        value: `${t.quantity.toLocaleString("en-IN")} pcs`,
                      },
                      {
                        label: "Rate / Brick",
                        value: `₹${t.ratePerBrick}`,
                      },
                      {
                        label: "Total Token Amount",
                        value: formatMoney(t.totalAmount),
                      },
                      {
                        label: "Your Share",
                        value: formatMoney(t.ownShare),
                      },
                      {
                        label: "Cement Used",
                        value: `${t.cementBagsUsed} bags`,
                      },
                      { label: "Labours", value: t.labours || "—" },
                      { label: "Notes", value: t.notes || "—" },
                    ],
                  })}
                  onFilteredDataChange={setFilteredTokens}
                  onSelectedRowsChange={setSelectedTokens}
                  exportFileName="atl-my-tokens"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="deliveries">
          <Card>
            <CardHeader>
              <CardTitle>Deliveries</CardTitle>
              <CardDescription>
                Brick delivery loads and unloading work you participated in.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={5} rows={4} />
              ) : (
                <DataTable
                  data={deliveries}
                  getRowId={(d) => d.id}
                  getDateValue={(d) => d.deliveryDate}
                  columns={[
                    {
                      id: "date",
                      header: "Date",
                      sortValue: (d) => d.deliveryDate,
                      cell: (d) => formatDisplayDate(d.deliveryDate),
                    },
                    {
                      id: "destination",
                      header: "Destination",
                      cell: (d) => d.destination,
                    },
                    {
                      id: "brick",
                      header: "Brick & Work",
                      cell: (d) => (
                        <div>
                          <div>{d.brickType}</div>
                          {d.deliveryWork && (
                            <div className="text-xs text-muted-foreground">
                              {d.deliveryWork}
                            </div>
                          )}
                        </div>
                      ),
                    },
                    {
                      id: "qty",
                      header: "Bricks",
                      sortValue: (d) => d.quantity,
                      className: "font-mono",
                      cell: (d) => `${d.quantity.toLocaleString("en-IN")} pcs`,
                    },
                    {
                      id: "transport",
                      header: "Driver / Vehicle",
                      cell: (d) => (
                        <div className="text-xs">
                          <div>{d.driver || "—"}</div>
                          <div className="text-muted-foreground">
                            {d.vehicle || "—"}
                          </div>
                        </div>
                      ),
                    },
                    {
                      id: "labours",
                      header: "Labours",
                      cell: (d) => (
                        <span className="line-clamp-2 max-w-[200px] text-xs text-muted-foreground">
                          {d.labours || "—"}
                        </span>
                      ),
                    },
                    {
                      id: "total",
                      header: "Total Pay",
                      sortValue: (d) => d.totalAmount,
                      className: "font-mono",
                      cell: (d) => (
                        <div>
                          <div>{formatMoney(d.totalAmount)}</div>
                          <div className="text-xs text-muted-foreground">
                            @ ₹{d.ratePerBrick}/pc
                          </div>
                        </div>
                      ),
                    },
                    {
                      id: "share",
                      header: "Your Share",
                      sortValue: (d) => d.ownShare,
                      className: "font-mono font-medium",
                      cell: (d) => (
                        <div>
                          <div>{formatMoney(d.ownShare)}</div>
                          <div className="text-[11px] font-normal text-muted-foreground">
                            ÷ {d.labourCount}{" "}
                            {d.labourCount === 1 ? "labour" : "labours"}
                          </div>
                        </div>
                      ),
                    },
                  ]}
                  getViewDetails={(d) => ({
                    title: `${d.destination} (${formatDisplayDate(d.deliveryDate)})`,
                    fields: [
                      {
                        label: "Date",
                        value: formatDisplayDate(d.deliveryDate),
                      },
                      { label: "Destination", value: d.destination },
                      { label: "Brick Type", value: d.brickType },
                      { label: "Unload Work", value: d.deliveryWork || "—" },
                      {
                        label: "Quantity",
                        value: `${d.quantity.toLocaleString("en-IN")} pcs`,
                      },
                      { label: "Rate / Brick", value: `₹${d.ratePerBrick}` },
                      {
                        label: "Total Amount",
                        value: formatMoney(d.totalAmount),
                      },
                      { label: "Your Share", value: formatMoney(d.ownShare) },
                      { label: "Driver", value: d.driver || "—" },
                      { label: "Vehicle", value: d.vehicle || "—" },
                      { label: "Labours", value: d.labours || "—" },
                      { label: "Notes", value: d.notes || "—" },
                    ],
                  })}
                  onFilteredDataChange={setFilteredDeliveries}
                  onSelectedRowsChange={setSelectedDeliveries}
                  exportFileName="atl-my-deliveries"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="day_wages">
          <Card>
            <CardHeader>
              <CardTitle>Day-Wage Works</CardTitle>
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
                      id: "workers",
                      header: "Workers",
                      cell: (w) => (
                        <span className="line-clamp-2 max-w-[200px] text-xs text-muted-foreground">
                          {w.workerName}
                        </span>
                      ),
                    },
                    {
                      id: "total",
                      header: "Total Wage",
                      sortValue: (w) => w.totalAmount,
                      className: "font-mono",
                      cell: (w) => (
                        <div>
                          <div>{formatMoney(w.totalAmount)}</div>
                          <div className="text-xs text-muted-foreground">
                            @ ₹{w.ratePerDay}/day
                          </div>
                        </div>
                      ),
                    },
                    {
                      id: "share",
                      header: "Your Share",
                      sortValue: (w) => w.ownShare,
                      className: "font-mono font-medium",
                      cell: (w) => (
                        <div>
                          <div>{formatMoney(w.ownShare)}</div>
                          <div className="text-[11px] font-normal text-muted-foreground">
                            ÷ {w.labourCount}{" "}
                            {w.labourCount === 1 ? "labour" : "labours"}
                          </div>
                        </div>
                      ),
                    },
                  ]}
                  getViewDetails={(w) => ({
                    title: `${w.labourRole} (${formatDisplayDate(w.workDate)})`,
                    fields: [
                      { label: "Date", value: formatDisplayDate(w.workDate) },
                      { label: "Project", value: w.project || "—" },
                      { label: "Role", value: w.labourRole },
                      { label: "Workers", value: w.workerName },
                      { label: "Rate / Day", value: `₹${w.ratePerDay}` },
                      {
                        label: "Total Wage",
                        value: formatMoney(w.totalAmount),
                      },
                      { label: "Your Share", value: formatMoney(w.ownShare) },
                      { label: "Notes", value: w.notes || "—" },
                    ],
                  })}
                  onFilteredDataChange={setFilteredDayWages}
                  onSelectedRowsChange={setSelectedDayWages}
                  exportFileName="atl-my-day-wages"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
