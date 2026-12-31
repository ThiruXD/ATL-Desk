"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  CheckIcon,
  FileTextIcon,
  FolderKanbanIcon,
  HammerIcon,
  MapPinIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { generateProjectPdf } from "@/lib/exports/pdf"

interface BrickRequirementRow {
  id: string
  projectId: string
  brickType: string
  totalRequiredBricks: number
  brickCost: number
}

interface ProjectRow {
  id: string
  name: string
  ownerName: string
  ownerNumber: string
  address: string
  gmapLocation: string | null
  roundTripKm: number
  status: "active" | "on_hold" | "completed" | "archived"
  labourWagePerDay: number
  bricklayingRatePerBrick: number
  createdAt: string
  brickRequirements: BrickRequirementRow[]
}

interface MasonTokenRow {
  id: string
  projectId: string
  workDate: string
  masonName: string
  floorSection: string
  brickType: string
  quantity: number
  ratePerBrick: number
  totalAmount: number
  approvalStatus: "pending" | "approved" | "rejected"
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

const PROJECT_STATUS_ITEMS = [
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
]

export function ConstructionManager() {
  const [activeTab, setActiveTab] = React.useState<"projects" | "tokens">(
    "projects"
  )
  const [projects, setProjects] = React.useState<ProjectRow[]>([])
  const [tokens, setTokens] = React.useState<MasonTokenRow[]>([])
  const [brickTypes, setBrickTypes] = React.useState<
    Array<{ value: string; label: string }>
  >([])
  const [dayWageRoles, setDayWageRoles] = React.useState<
    Array<{ value: string; label: string; costPerDay: number }>
  >([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // New Project dialog state
  const [isProjectOpen, setIsProjectOpen] = React.useState(false)
  const [pName, setPName] = React.useState("")
  const [pOwnerName, setPOwnerName] = React.useState("")
  const [pOwnerNumber, setPOwnerNumber] = React.useState("")
  const [pAddress, setPAddress] = React.useState("")
  const [pGmap, setPGmap] = React.useState("")
  const [pRoundTripKm, setPRoundTripKm] = React.useState("0")
  const [pStatus, setPStatus] = React.useState<ProjectRow["status"]>("active")
  const [pBaseWageRole, setPBaseWageRole] = React.useState("")
  const [pBaseWage, setPBaseWage] = React.useState("0")
  const [pSiteCommission, setPSiteCommission] = React.useState("0")
  const [pBrickReqs, setPBrickReqs] = React.useState<
    Array<{ brickType: string; totalRequiredBricks: string; brickCost: string }>
  >([{ brickType: "", totalRequiredBricks: "", brickCost: "" }])
  const [formError, setFormError] = React.useState<string | null>(null)

  // New Mason Token dialog state
  const [isTokenOpen, setIsTokenOpen] = React.useState(false)
  const [tProjectId, setTProjectId] = React.useState("")
  const [tDate, setTDate] = React.useState(todayIso)
  const [tMasonName, setTMasonName] = React.useState("")
  const [tFloorSection, setTFloorSection] = React.useState("")
  const [tBrickType, setTBrickType] = React.useState("")
  const [tQuantity, setTQuantity] = React.useState("")
  const [tRate, setTRate] = React.useState("")
  const [tNotes, setTNotes] = React.useState("")

  // Delete confirmation state
  const [deletingItem, setDeletingItem] = React.useState<{
    kind: "project" | "mason_token"
    id: string
    label: string
  } | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [res, settingsRes] = await Promise.all([
          fetch("/api/construction"),
          fetch("/api/settings/brick-costs"),
        ])
        const data = (await res.json()) as {
          projects?: ProjectRow[]
          tokens?: MasonTokenRow[]
          error?: string
        }
        const settingsData = (await settingsRes.json()) as {
          manufacturing?: Array<{ brickType: string }>
          dayWages?: Array<{ labourRole: string; costPerDay: number }>
        }
        if (cancelled) return
        if (!res.ok) {
          setError(data.error ?? "Failed to load construction data.")
          return
        }
        setProjects(data.projects ?? [])
        setTokens(data.tokens ?? [])

        const uniqueTypes = Array.from(
          new Set((settingsData.manufacturing ?? []).map((b) => b.brickType))
        ).sort((a, b) => a.localeCompare(b))
        setBrickTypes(uniqueTypes.map((t) => ({ value: t, label: t })))

        const wages = (settingsData.dayWages ?? []).map((w) => ({
          value: w.labourRole,
          label: `${w.labourRole} (${w.costPerDay}/day)`,
          costPerDay: w.costPerDay,
        }))
        setDayWageRoles(wages)
        if (wages.length > 0) {
          setPBaseWageRole(wages[0].value)
          setPBaseWage(String(wages[0].costPerDay))
        }
      } catch {
        if (!cancelled) setError("Network error while loading construction data.")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const projectMap = React.useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  )

  const projectSelectItems = React.useMemo(
    () => projects.map((p) => ({ value: p.id, label: p.name })),
    [projects]
  )

  async function handleCreateProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    if (!pName.trim() || !pOwnerName.trim() || !pOwnerNumber.trim() || !pAddress.trim()) {
      setFormError("Project name, owner name, owner number, and address are required.")
      return
    }

    const chosenTypes = pBrickReqs
      .map((r) => r.brickType.trim().toLowerCase())
      .filter(Boolean)
    if (new Set(chosenTypes).size !== chosenTypes.length) {
      setFormError("Duplicate brick types are not allowed in Brick Requirements.")
      return
    }

    const totalWagePerDay =
      Number(pBaseWage || 0) + Number(pSiteCommission || 0)

    setIsSubmitting(true)
    try {
      const res = await fetch("/api/construction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "project",
          name: pName.trim(),
          ownerName: pOwnerName.trim(),
          ownerNumber: pOwnerNumber.trim(),
          address: pAddress.trim(),
          gmapLocation: pGmap.trim() || null,
          roundTripKm: Number(pRoundTripKm || 0),
          status: pStatus,
          labourWagePerDay: totalWagePerDay,
          brickRequirements: pBrickReqs.map((r) => ({
            brickType: r.brickType.trim(),
            totalRequiredBricks: Number(r.totalRequiredBricks || 0),
            brickCost: Number(r.brickCost || 0),
          })),
        }),
      })
      const data = (await res.json()) as { project?: ProjectRow; error?: string }
      if (!res.ok || !data.project) {
        setFormError(data.error ?? "Failed to create project.")
        return
      }
      setProjects((prev) => [data.project!, ...prev])
      setIsProjectOpen(false)
      setPName("")
      setPOwnerName("")
      setPOwnerNumber("")
      setPAddress("")
      setPGmap("")
      setPRoundTripKm("0")
      setPBrickReqs([{ brickType: "", totalRequiredBricks: "", brickCost: "" }])
    } catch {
      setFormError("Network error while creating project.")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleCreateToken(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    if (!tProjectId || !tMasonName.trim() || !tFloorSection.trim() || !tBrickType.trim()) {
      setFormError("Please fill all required token fields.")
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch("/api/construction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "mason_token",
          projectId: tProjectId,
          workDate: tDate,
          masonName: tMasonName.trim(),
          floorSection: tFloorSection.trim(),
          brickType: tBrickType.trim(),
          quantity: Number(tQuantity),
          ratePerBrick: Number(tRate),
          notes: tNotes.trim() || null,
        }),
      })
      const data = (await res.json()) as { token?: MasonTokenRow; error?: string }
      if (!res.ok || !data.token) {
        setFormError(data.error ?? "Failed to submit token.")
        return
      }
      setTokens((prev) => [data.token!, ...prev])
      setIsTokenOpen(false)
      setTMasonName("")
      setTFloorSection("")
      setTBrickType("")
      setTQuantity("")
      setTNotes("")
    } catch {
      setFormError("Network error while submitting token.")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleApproval(
    tokenId: string,
    approvalStatus: "approved" | "rejected"
  ) {
    const res = await fetch("/api/construction", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "token_approval", id: tokenId, approvalStatus }),
    })
    if (res.ok) {
      setTokens((prev) =>
        prev.map((t) => (t.id === tokenId ? { ...t, approvalStatus } : t))
      )
    }
  }

  async function confirmDelete() {
    if (!deletingItem) return
    setIsDeleting(true)
    try {
      const res = await fetch(
        `/api/construction?id=${encodeURIComponent(deletingItem.id)}&kind=${deletingItem.kind}`,
        { method: "DELETE" }
      )
      if (!res.ok) {
        setError("Failed to delete record.")
        return
      }
      if (deletingItem.kind === "project") {
        setProjects((prev) => prev.filter((p) => p.id !== deletingItem.id))
        setTokens((prev) => prev.filter((t) => t.projectId !== deletingItem.id))
      } else {
        setTokens((prev) => prev.filter((t) => t.id !== deletingItem.id))
      }
      setDeletingItem(null)
    } finally {
      setIsDeleting(false)
    }
  }

  async function exportProjectPdf(project: ProjectRow) {
    const projectTokens = tokens.filter(
      (t) => t.projectId === project.id && t.approvalStatus === "approved"
    )
    const items = projectTokens.map((t) => ({
      date: t.workDate,
      category: t.floorSection,
      description: `${t.masonName} — ${t.brickType}`,
      quantity: t.quantity,
      unitCost: t.ratePerBrick,
      totalAmount: t.totalAmount,
    }))

    const pdfBytes = await generateProjectPdf({
      projectCode: project.id.slice(0, 8).toUpperCase(),
      projectName: project.name,
      clientName: `${project.ownerName} (${project.ownerNumber})`,
      items,
    })

    const blob = new Blob([new Uint8Array(pdfBytes)], {
      type: "application/pdf",
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${project.name.toLowerCase().replace(/\s+/g, "-")}-report.pdf`
    a.click()
    URL.revokeObjectURL(url)
  }

  const activeProjectsCount = projects.filter((p) => p.status === "active").length
  const pendingTokensCount = tokens.filter(
    (t) => t.approvalStatus === "pending"
  ).length
  const approvedTotal = tokens
    .filter((t) => t.approvalStatus === "approved")
    .reduce((s, t) => s + t.totalAmount, 0)

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Construction Error</AlertTitle>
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
                <span>Projects</span>
                <FolderKanbanIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{projects.length} Sites</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {activeProjectsCount} active construction sites
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Pending Approvals</span>
                <HammerIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{pendingTokensCount} Tokens</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Mason bricklaying tokens awaiting review
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Approved Bricklaying</CardDescription>
              <CardTitle>{formatMoney(approvedTotal)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Calculated using project-specific bricklaying rates
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs
        value={activeTab}
        className="flex flex-col gap-4"
        onValueChange={(v) => setActiveTab(v as "projects" | "tokens")}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="grid h-auto w-full grid-cols-2 sm:inline-flex sm:h-8 sm:w-fit">
            <TabsTrigger value="projects" className="min-w-0 px-2 py-1.5 sm:px-3">
              <FolderKanbanIcon className="hidden sm:block" />
              <span className="truncate">Projects ({projects.length})</span>
            </TabsTrigger>
            <TabsTrigger value="tokens" className="min-w-0 px-2 py-1.5 sm:px-3">
              <HammerIcon className="hidden sm:block" />
              <span className="truncate">Mason Tokens ({tokens.length})</span>
            </TabsTrigger>
          </TabsList>

          {activeTab === "projects" ? (
            <Button
              type="button"
              onClick={() => {
                setFormError(null)
                setIsProjectOpen(true)
              }}
            >
              <PlusIcon data-icon="inline-start" />
              New Project
            </Button>
          ) : (
            <Button
              type="button"
              disabled={projects.length === 0}
              onClick={() => {
                setFormError(null)
                setTDate(todayIso())
                setIsTokenOpen(true)
              }}
            >
              <PlusIcon data-icon="inline-start" />
              Submit Mason Token
            </Button>
          )}
        </div>

        <TabsContent value="projects">
          <Card>
            <CardHeader>
              <CardTitle>Construction Projects</CardTitle>
              <CardDescription>
                Site details, multi-brick requirements, project-specific labour
                wage rates, and dynamic bricklaying rates.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={5} rows={4} />
              ) : projects.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <FolderKanbanIcon />
                    </EmptyMedia>
                    <EmptyTitle>No construction projects yet</EmptyTitle>
                    <EmptyDescription>
                      Click &ldquo;New Project&rdquo; to add owner details, brick
                      requirements, and project-specific rates.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project &amp; Owner</TableHead>
                      <TableHead>Brick Requirements</TableHead>
                      <TableHead>Labour Wage / Day</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {projects.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <div className="font-medium">{p.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {p.ownerName} · {p.ownerNumber}
                          </div>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <span className="truncate max-w-48">{p.address}</span>
                            {p.gmapLocation && (
                              <a
                                href={p.gmapLocation}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center text-primary hover:underline"
                                title="Open Google Maps"
                              >
                                <MapPinIcon className="size-3" />
                              </a>
                            )}
                          </div>
                          {p.roundTripKm > 0 && (
                            <div className="text-xs text-muted-foreground">
                              {p.roundTripKm} km round trip
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {p.brickRequirements.length === 0 ? (
                            <span className="text-muted-foreground">None</span>
                          ) : (
                            <div className="flex flex-col gap-0.5">
                              {p.brickRequirements.map((req) => (
                                <span key={req.id}>
                                  {req.brickType}:{" "}
                                  {req.totalRequiredBricks.toLocaleString()} @{" "}
                                  {formatMoney(req.brickCost)}
                                </span>
                              ))}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-mono">
                          {formatMoney(p.labourWagePerDay)} / day
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              p.status === "active"
                                ? "success"
                                : p.status === "on_hold"
                                  ? "warning"
                                  : p.status === "completed"
                                    ? "info"
                                    : "secondary"
                            }
                          >
                            {p.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Export PDF for ${p.name}`}
                              onClick={() => void exportProjectPdf(p)}
                            >
                              <FileTextIcon />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Delete project ${p.name}`}
                              onClick={() =>
                                setDeletingItem({
                                  kind: "project",
                                  id: p.id,
                                  label: p.name,
                                })
                              }
                            >
                              <Trash2Icon />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tokens">
          <Card>
            <CardHeader>
              <CardTitle>Mason Bricklaying Tokens</CardTitle>
              <CardDescription>
                Submitted by masons with project-specific bricklaying rates and
                approval workflow.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={6} rows={4} />
              ) : tokens.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <HammerIcon />
                    </EmptyMedia>
                    <EmptyTitle>No mason tokens submitted</EmptyTitle>
                    <EmptyDescription>
                      Create a project first, then submit mason bricklaying
                      tokens for approval.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date &amp; Site</TableHead>
                      <TableHead>Mason &amp; Floor</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Approval</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tokens.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell>
                          <div className="font-medium">
                            {projectMap.get(t.projectId)?.name ?? "Project"}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {t.workDate}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{t.masonName}</div>
                          <div className="text-xs text-muted-foreground">
                            {t.floorSection} · {t.brickType}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono">
                          {t.quantity.toLocaleString()}
                        </TableCell>
                        <TableCell className="font-mono">
                          {formatMoney(t.totalAmount)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              t.approvalStatus === "approved"
                                ? "success"
                                : t.approvalStatus === "rejected"
                                  ? "destructive"
                                  : "warning"
                            }
                          >
                            {t.approvalStatus}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {t.approvalStatus === "pending" && (
                              <>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Approve ${t.masonName}`}
                                  onClick={() =>
                                    void handleApproval(t.id, "approved")
                                  }
                                >
                                  <CheckIcon />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Reject ${t.masonName}`}
                                  onClick={() =>
                                    void handleApproval(t.id, "rejected")
                                  }
                                >
                                  <XIcon />
                                </Button>
                              </>
                            )}
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Delete token ${t.masonName}`}
                              onClick={() =>
                                setDeletingItem({
                                  kind: "mason_token",
                                  id: t.id,
                                  label: `${t.masonName} (${t.workDate})`,
                                })
                              }
                            >
                              <Trash2Icon />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* New Project Dialog */}
      <Dialog
        open={isProjectOpen}
        onOpenChange={(open) => !isSubmitting && setIsProjectOpen(open)}
      >
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New Construction Project</DialogTitle>
            <DialogDescription>
              Configure site details, brick requirements, and project-specific
              labour wage rate.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateProject} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="cp-name">Project Name</FieldLabel>
                <Input
                  id="cp-name"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="e.g. Green Valley Villa"
                  required
                />
              </Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="cp-owner">Owner Name</FieldLabel>
                  <Input
                    id="cp-owner"
                    value={pOwnerName}
                    onChange={(e) => setPOwnerName(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="cp-phone">Owner Number</FieldLabel>
                  <Input
                    id="cp-phone"
                    value={pOwnerNumber}
                    onChange={(e) => setPOwnerNumber(e.target.value)}
                    required
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="cp-address">Address</FieldLabel>
                <Input
                  id="cp-address"
                  value={pAddress}
                  onChange={(e) => setPAddress(e.target.value)}
                  required
                />
              </Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="cp-gmap">GMAP Location URL</FieldLabel>
                  <Input
                    id="cp-gmap"
                    value={pGmap}
                    onChange={(e) => setPGmap(e.target.value)}
                    placeholder="https://maps.google.com/..."
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="cp-km">Round Trip (km)</FieldLabel>
                  <Input
                    id="cp-km"
                    type="number"
                    min="0"
                    step="0.1"
                    value={pRoundTripKm}
                    onChange={(e) => setPRoundTripKm(e.target.value)}
                    placeholder="0"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="cp-status">Project Status</FieldLabel>
                  <Select
                    items={PROJECT_STATUS_ITEMS}
                    value={pStatus}
                    onValueChange={(v) => {
                      if (v) setPStatus(v as ProjectRow["status"])
                    }}
                  >
                    <SelectTrigger id="cp-status" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {PROJECT_STATUS_ITEMS.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="cp-wage-role">
                    Regular Labour Day-Wage
                  </FieldLabel>
                  {dayWageRoles.length > 0 ? (
                    <Select
                      items={dayWageRoles}
                      value={pBaseWageRole || null}
                      onValueChange={(val) => {
                        if (!val) return
                        setPBaseWageRole(val)
                        const found = dayWageRoles.find((w) => w.value === val)
                        if (found) setPBaseWage(String(found.costPerDay))
                      }}
                    >
                      <SelectTrigger id="cp-wage-role" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {dayWageRoles.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      id="cp-wage-role"
                      type="number"
                      min="0"
                      step="0.01"
                      value={pBaseWage}
                      onChange={(e) => setPBaseWage(e.target.value)}
                    />
                  )}
                </Field>
                <Field>
                  <FieldLabel htmlFor="cp-commission">
                    Site Commission / Day
                  </FieldLabel>
                  <Input
                    id="cp-commission"
                    type="number"
                    min="0"
                    step="0.01"
                    value={pSiteCommission}
                    onChange={(e) => setPSiteCommission(e.target.value)}
                  />
                </Field>
              </div>
              <FieldDescription>
                Total Project Labour Wage:{" "}
                <strong className="font-mono text-foreground">
                  {formatMoney(Number(pBaseWage || 0) + Number(pSiteCommission || 0))} / day
                </strong>{" "}
                (Regular {formatMoney(Number(pBaseWage || 0))} + Commission{" "}
                {formatMoney(Number(pSiteCommission || 0))})
              </FieldDescription>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <FieldLabel>Brick Requirements</FieldLabel>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={
                      brickTypes.length > 0 &&
                      pBrickReqs.length >= brickTypes.length
                    }
                    onClick={() =>
                      setPBrickReqs((prev) => [
                        ...prev,
                        { brickType: "", totalRequiredBricks: "", brickCost: "" },
                      ])
                    }
                  >
                    <PlusIcon data-icon="inline-start" />
                    Add Brick Row
                  </Button>
                </div>
                {pBrickReqs.map((row, idx) => {
                  const selectedElsewhere = new Set(
                    pBrickReqs
                      .filter((_, i) => i !== idx)
                      .map((r) => r.brickType)
                      .filter(Boolean)
                  )
                  const availableBrickTypes = brickTypes.filter(
                    (item) =>
                      item.value === row.brickType ||
                      !selectedElsewhere.has(item.value)
                  )

                  return (
                  <div
                    key={idx}
                    className="grid grid-cols-[1fr_1fr_auto] gap-2 rounded-md border p-2 sm:grid-cols-[1fr_90px_90px_auto] sm:border-0 sm:p-0"
                  >
                    {brickTypes.length > 0 ? (
                      <Select
                        items={[
                          { value: null, label: "Brick type" },
                          ...availableBrickTypes,
                        ]}
                        value={row.brickType || null}
                        onValueChange={(val) =>
                          setPBrickReqs((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, brickType: val ?? "" } : r
                            )
                          )
                        }
                      >
                        <SelectTrigger className="col-span-3 w-full sm:col-span-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {availableBrickTypes.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        placeholder="Brick type"
                        className="col-span-3 sm:col-span-1"
                        value={row.brickType}
                        onChange={(e) =>
                          setPBrickReqs((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, brickType: e.target.value } : r
                            )
                          )
                        }
                      />
                    )}
                    <Input
                      type="number"
                      min="1"
                      placeholder="Qty"
                      value={row.totalRequiredBricks}
                      onChange={(e) =>
                        setPBrickReqs((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? { ...r, totalRequiredBricks: e.target.value }
                              : r
                          )
                        )
                      }
                    />
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Cost"
                      value={row.brickCost}
                      onChange={(e) =>
                        setPBrickReqs((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, brickCost: e.target.value } : r
                          )
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={pBrickReqs.length === 1}
                      onClick={() =>
                        setPBrickReqs((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                  )
                })}
              </div>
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
                onClick={() => setIsProjectOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating..." : "Create Project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Submit Mason Token Dialog */}
      <Dialog
        open={isTokenOpen}
        onOpenChange={(open) => !isSubmitting && setIsTokenOpen(open)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Mason Bricklaying Token</DialogTitle>
            <DialogDescription>
              Log mason bricklaying work; rate per brick is paid from brick
              cost.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateToken} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="mt-project">Project</FieldLabel>
                <Select
                  items={projectSelectItems}
                  value={tProjectId || null}
                  onValueChange={(val) => {
                    if (val) setTProjectId(val)
                  }}
                >
                  <SelectTrigger id="mt-project" className="w-full">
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="mt-date">Date</FieldLabel>
                  <Input
                    id="mt-date"
                    type="date"
                    value={tDate}
                    onChange={(e) => setTDate(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="mt-mason">Mason Name</FieldLabel>
                  <Input
                    id="mt-mason"
                    value={tMasonName}
                    onChange={(e) => setTMasonName(e.target.value)}
                    required
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="mt-floor">Floor / Section</FieldLabel>
                  <Input
                    id="mt-floor"
                    placeholder="e.g. Ground Floor"
                    value={tFloorSection}
                    onChange={(e) => setTFloorSection(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="mt-brick">Brick Type</FieldLabel>
                  <Input
                    id="mt-brick"
                    placeholder="e.g. Red Clay"
                    value={tBrickType}
                    onChange={(e) => setTBrickType(e.target.value)}
                    required
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="mt-qty">Quantity (bricks)</FieldLabel>
                  <Input
                    id="mt-qty"
                    type="number"
                    min="1"
                    value={tQuantity}
                    onChange={(e) => setTQuantity(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="mt-rate">Rate / Brick</FieldLabel>
                  <Input
                    id="mt-rate"
                    type="number"
                    min="0"
                    step="0.01"
                    value={tRate}
                    onChange={(e) => setTRate(e.target.value)}
                    required
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="mt-notes">Notes (optional)</FieldLabel>
                <Input
                  id="mt-notes"
                  value={tNotes}
                  onChange={(e) => setTNotes(e.target.value)}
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
                onClick={() => setIsTokenOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Submitting..." : "Submit Token"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deletingItem)}
        onOpenChange={(open) => !open && setDeletingItem(null)}
        title={`Delete ${deletingItem?.label ?? "item"}?`}
        description="This construction record will be permanently removed. This action cannot be undone."
        isDeleting={isDeleting}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
