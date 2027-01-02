"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircleIcon,
  ExternalLinkIcon,
  UserCheckIcon,
  UsersIcon,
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
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { FlippableAvatar } from "@/components/ui/flippable-avatar"
import { CardSkeleton, TableSkeleton } from "@/components/ui/skeleton-presets"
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
  const [labours, setLabours] = React.useState<LabourProfileRow[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const res = await fetch("/api/labour-portal?scope=manager&limit=10")
        const data = (await res.json()) as {
          labours?: LabourProfileRow[]
          error?: string
        }
        if (cancelled) return
        if (!res.ok) {
          setError(data.error ?? "Could not load Labour Manager portal.")
          return
        }
        setLabours(data.labours ?? [])
      } catch {
        if (!cancelled) {
          setError("Network error while loading Labour Manager portal.")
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

  const activeCount = labours.filter((l) => l.isActive).length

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
        <div className="grid gap-4 sm:grid-cols-2">
          <CardSkeleton lines={1} />
          <CardSkeleton lines={1} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Assigned Labours</span>
                <UsersIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{labours.length} Labours</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Team members assigned under your supervision
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Active Labours</span>
                <UserCheckIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{activeCount} Active</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Available for Manufacturing token assignment
            </CardContent>
          </Card>
        </div>
      )}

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
                  Assign a Labour Manager to labour profiles in Profiles &amp;
                  Access.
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
    </div>
  )
}
