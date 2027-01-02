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
  const [editingLabour, setEditingLabour] =
    React.useState<LabourProfileRow | null>(null)
  const [editEmail, setEditEmail] = React.useState("")
  const [editError, setEditError] = React.useState<string | null>(null)
  const [isSavingEmail, setIsSavingEmail] = React.useState(false)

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

  function openEditEmail(row: LabourProfileRow) {
    setEditingLabour(row)
    setEditEmail(row.email)
    setEditError(null)
  }

  async function handleSaveEmail(e: React.FormEvent) {
    e.preventDefault()
    if (!editingLabour) return
    setEditError(null)
    setIsSavingEmail(true)
    try {
      const res = await fetch("/api/labour-portal", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "labour_email",
          id: editingLabour.id,
          email: editEmail.trim().toLowerCase(),
        }),
      })
      const data = (await res.json()) as {
        updated?: { id: string; email: string }
        error?: string
      }
      if (!res.ok) {
        setEditError(data.error ?? "Failed to update email.")
        return
      }
      if (data.updated) {
        const updatedEmail = data.updated.email
        setLabours((prev) =>
          prev.map((l) =>
            l.id === editingLabour.id ? { ...l, email: updatedEmail } : l
          )
        )
      }
      setEditingLabour(null)
    } catch {
      setEditError("Network error while updating email.")
    } finally {
      setIsSavingEmail(false)
    }
  }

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
                          {l.email}
                          {l.phone ? ` · ${l.phone}` : ""}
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
              onEdit={(l) => openEditEmail(l)}
              exportFileName="atl-assigned-labours"
            />
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(editingLabour)}
        onOpenChange={(open) => {
          if (!open && !isSavingEmail) {
            setEditingLabour(null)
            setEditError(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Labour Email</DialogTitle>
            <DialogDescription>
              Update the login email address for {editingLabour?.name}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEmail} className="flex flex-col gap-4">
            {editError && (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertTitle>Could not update email</AlertTitle>
                <AlertDescription>{editError}</AlertDescription>
              </Alert>
            )}
            <Field>
              <FieldLabel htmlFor="labour-edit-email">Email Address</FieldLabel>
              <Input
                id="labour-edit-email"
                type="email"
                required
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="labour@example.com"
              />
            </Field>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSavingEmail}
                onClick={() => setEditingLabour(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSavingEmail}>
                {isSavingEmail ? "Updating..." : "Update Email"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
