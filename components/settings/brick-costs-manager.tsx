"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  FactoryIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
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
import type {
  BrickCostCategory,
  BrickCostRecord,
} from "@/lib/settings/brick-costs"

function formatCurrency(value: number) {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })
}

export function BrickCostsManager() {
  const [activeTab, setActiveTab] =
    React.useState<BrickCostCategory>("manufacturing")
  const [manufacturing, setManufacturing] = React.useState<BrickCostRecord[]>(
    []
  )
  const [delivery, setDelivery] = React.useState<BrickCostRecord[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [setupRequired, setSetupRequired] = React.useState(false)

  // Add form state
  const [brickType, setBrickType] = React.useState("")
  const [costPerBrick, setCostPerBrick] = React.useState("")
  const [formError, setFormError] = React.useState<string | null>(null)

  // Edit dialog state
  const [editingItem, setEditingItem] = React.useState<{
    category: BrickCostCategory
    item: BrickCostRecord
  } | null>(null)
  const [editBrickType, setEditBrickType] = React.useState("")
  const [editCostPerBrick, setEditCostPerBrick] = React.useState("")

  React.useEffect(() => {
    let cancelled = false

    async function fetchInitialCosts() {
      try {
        const response = await fetch("/api/settings/brick-costs", {
          cache: "no-store",
        })
        const data = (await response.json()) as {
          manufacturing?: BrickCostRecord[]
          delivery?: BrickCostRecord[]
          error?: string
          setupRequired?: boolean
        }

        if (cancelled) return

        if (!response.ok) {
          setSetupRequired(Boolean(data.setupRequired))
          setError(data.error ?? "Failed to load brick cost settings.")
          return
        }

        setSetupRequired(false)
        setManufacturing(data.manufacturing ?? [])
        setDelivery(data.delivery ?? [])
      } catch {
        if (!cancelled) {
          setError("Network error while loading brick cost settings.")
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void fetchInitialCosts()

    return () => {
      cancelled = true
    }
  }, [])

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const trimmedType = brickType.trim()
    const numericCost = Number(costPerBrick)
    if (!trimmedType) {
      setFormError("Enter a brick type (e.g., Red Clay, Fly Ash, Solid Block).")
      return
    }
    if (!Number.isFinite(numericCost) || numericCost < 0) {
      setFormError("Enter a valid non-negative cost per brick.")
      return
    }

    setIsSubmitting(true)
    try {
      const response = await fetch("/api/settings/brick-costs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: activeTab,
          brickType: trimmedType,
          costPerBrick: numericCost,
        }),
      })
      const data = (await response.json()) as {
        item?: BrickCostRecord
        error?: string
      }

      if (!response.ok || !data.item) {
        setFormError(data.error ?? "Could not save brick cost.")
        return
      }

      const saved = data.item
      if (activeTab === "manufacturing") {
        setManufacturing((prev) =>
          [...prev, saved].sort((a, b) =>
            a.brickType.localeCompare(b.brickType)
          )
        )
      } else {
        setDelivery((prev) =>
          [...prev, saved].sort((a, b) =>
            a.brickType.localeCompare(b.brickType)
          )
        )
      }

      setBrickType("")
      setCostPerBrick("")
    } catch {
      setFormError("Failed to save brick cost.")
    } finally {
      setIsSubmitting(false)
    }
  }

  function openEditDialog(category: BrickCostCategory, item: BrickCostRecord) {
    setEditingItem({ category, item })
    setEditBrickType(item.brickType)
    setEditCostPerBrick(String(item.costPerBrick))
  }

  async function handleUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingItem) return

    const numericCost = Number(editCostPerBrick)
    if (!editBrickType.trim() || !Number.isFinite(numericCost) || numericCost < 0) {
      return
    }

    setIsSubmitting(true)
    try {
      const response = await fetch("/api/settings/brick-costs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingItem.item.id,
          category: editingItem.category,
          brickType: editBrickType.trim(),
          costPerBrick: numericCost,
          isActive: editingItem.item.isActive,
        }),
      })
      const data = (await response.json()) as {
        item?: BrickCostRecord
        error?: string
      }

      if (!response.ok || !data.item) {
        setError(data.error ?? "Failed to update brick cost.")
        return
      }

      const updated = data.item
      const updater = (list: BrickCostRecord[]) =>
        list
          .map((row) => (row.id === updated.id ? updated : row))
          .sort((a, b) => a.brickType.localeCompare(b.brickType))

      if (editingItem.category === "manufacturing") {
        setManufacturing(updater)
      } else {
        setDelivery(updater)
      }
      setEditingItem(null)
    } catch {
      setError("Failed to update brick cost.")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete(category: BrickCostCategory, id: string) {
    try {
      const response = await fetch(
        `/api/settings/brick-costs?id=${encodeURIComponent(id)}&category=${category}`,
        { method: "DELETE" }
      )
      if (!response.ok) {
        const data = (await response.json()) as { error?: string }
        setError(data.error ?? "Failed to delete entry.")
        return
      }

      if (category === "manufacturing") {
        setManufacturing((prev) => prev.filter((item) => item.id !== id))
      } else {
        setDelivery((prev) => prev.filter((item) => item.id !== id))
      }
    } catch {
      setError("Failed to delete brick cost.")
    }
  }

  const avgManufacturing =
    manufacturing.length > 0
      ? manufacturing.reduce((sum, item) => sum + item.costPerBrick, 0) /
        manufacturing.length
      : 0

  const avgDelivery =
    delivery.length > 0
      ? delivery.reduce((sum, item) => sum + item.costPerBrick, 0) /
        delivery.length
      : 0

  function renderTable(category: BrickCostCategory, items: BrickCostRecord[]) {
    if (isLoading) {
      return <TableSkeleton columns={4} rows={4} />
    }

    if (items.length === 0) {
      return (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              {category === "manufacturing" ? <FactoryIcon /> : <TruckIcon />}
            </EmptyMedia>
            <EmptyTitle>
              No{" "}
              {category === "manufacturing"
                ? "manufacturing costs"
                : "delivery costs"}{" "}
              configured
            </EmptyTitle>
            <EmptyDescription>
              Add your first brick type and cost per brick above to use it in
              project costing and exports.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )
    }

    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Bricks Type</TableHead>
            <TableHead>Cost per Brick</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              <TableCell className="font-medium">{item.brickType}</TableCell>
              <TableCell className="font-mono">
                {formatCurrency(item.costPerBrick)}
              </TableCell>
              <TableCell>
                <Badge variant={item.isActive ? "success" : "secondary"}>
                  {item.isActive ? "Active" : "Inactive"}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${item.brickType}`}
                    onClick={() => openEditDialog(category, item)}
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete ${item.brickType}`}
                    onClick={() => handleDelete(category, item.id)}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant={setupRequired ? "default" : "destructive"}>
          <AlertCircleIcon />
          <AlertTitle>
            {setupRequired
              ? "Database connection required"
              : "Could not load settings"}
          </AlertTitle>
          <AlertDescription>
            {setupRequired
              ? "Configure TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in .env.local and run `bun run db:push` to persist brick cost settings."
              : error}
          </AlertDescription>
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
                <span>Manufacturing Rates</span>
                <FactoryIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{manufacturing.length} Brick Types</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Avg cost per brick: {formatCurrency(avgManufacturing)}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Delivery Rates</span>
                <TruckIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{delivery.length} Brick Types</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Avg cost per brick: {formatCurrency(avgDelivery)}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Combined Avg Landed Rate</CardDescription>
              <CardTitle>
                {formatCurrency(avgManufacturing + avgDelivery)} / brick
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Manufacturing + delivery baseline across configured types.
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          setActiveTab(value as BrickCostCategory)
          setFormError(null)
        }}
      >
        <TabsList>
          <TabsTrigger value="manufacturing">
            <FactoryIcon />
            <span>Manufacturing Costs</span>
          </TabsTrigger>
          <TabsTrigger value="delivery">
            <TruckIcon />
            <span>Delivery Costs</span>
          </TabsTrigger>
        </TabsList>

        <Card>
          <CardHeader>
            <CardTitle>
              {activeTab === "manufacturing"
                ? "Add Brick Manufacturing Cost"
                : "Add Brick Delivery Cost"}
            </CardTitle>
            <CardDescription>
              {activeTab === "manufacturing"
                ? "Configure production cost per brick for each brick type."
                : "Configure transport and delivery cost per brick for each brick type."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd}>
              <FieldGroup className="grid gap-4 sm:grid-cols-[1fr_200px_auto] sm:items-end">
                <Field data-invalid={Boolean(formError) || undefined}>
                  <FieldLabel htmlFor="brick-type-input">Bricks Type</FieldLabel>
                  <Input
                    id="brick-type-input"
                    placeholder="e.g. Red Clay Brick"
                    value={brickType}
                    aria-invalid={Boolean(formError) || undefined}
                    onChange={(e) => setBrickType(e.target.value)}
                  />
                </Field>

                <Field data-invalid={Boolean(formError) || undefined}>
                  <FieldLabel htmlFor="cost-per-brick-input">
                    Cost per Brick
                  </FieldLabel>
                  <Input
                    id="cost-per-brick-input"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={costPerBrick}
                    aria-invalid={Boolean(formError) || undefined}
                    onChange={(e) => setCostPerBrick(e.target.value)}
                  />
                </Field>

                <Button type="submit" disabled={isSubmitting || setupRequired}>
                  <PlusIcon data-icon="inline-start" />
                  Save Rate
                </Button>
              </FieldGroup>
              {formError && (
                <FieldDescription className="mt-2 text-destructive">
                  {formError}
                </FieldDescription>
              )}
            </form>
          </CardContent>
        </Card>

        <TabsContent value="manufacturing">
          <Card>
            <CardHeader>
              <CardTitle>Brick Manufacturing Costs</CardTitle>
              <CardDescription>
                Configured manufacturing cost per brick by brick type.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {renderTable("manufacturing", manufacturing)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="delivery">
          <Card>
            <CardHeader>
              <CardTitle>Brick Delivery Costs</CardTitle>
              <CardDescription>
                Configured delivery cost per brick by brick type.
              </CardDescription>
            </CardHeader>
            <CardContent>{renderTable("delivery", delivery)}</CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(editingItem)}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Edit{" "}
              {editingItem?.category === "manufacturing"
                ? "Manufacturing Cost"
                : "Delivery Cost"}
            </DialogTitle>
            <DialogDescription>
              Update the brick type name or cost per brick.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpdate} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="edit-brick-type">Bricks Type</FieldLabel>
                <Input
                  id="edit-brick-type"
                  value={editBrickType}
                  onChange={(e) => setEditBrickType(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-cost-per-brick">
                  Cost per Brick
                </FieldLabel>
                <Input
                  id="edit-cost-per-brick"
                  type="number"
                  min="0"
                  step="0.01"
                  value={editCostPerBrick}
                  onChange={(e) => setEditCostPerBrick(e.target.value)}
                  required
                />
              </Field>
            </FieldGroup>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingItem(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
