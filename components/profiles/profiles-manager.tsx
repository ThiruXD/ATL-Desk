"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  PlusIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  UploadIcon,
  UserCheckIcon,
  UsersIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useSession } from "@/lib/auth-client"
import {
  DICEBEAR_STYLES,
  type DiceBearStyle,
  getDiceBearAvatarUrl,
  resolveProfileAvatar,
} from "@/lib/avatar"
import { useUploadThing } from "@/lib/uploadthing"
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
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { ProfileRecord } from "@/lib/profiles"
import {
  getRoleMetadata,
  ROLE_METADATA,
  ROLE_PERMISSIONS,
  USER_ROLES,
  type UserRole,
} from "@/lib/rbac"

const ROLE_SELECT_ITEMS = USER_ROLES.map((role) => ({
  value: role,
  label: `${ROLE_METADATA[role].label} (${role})`,
}))

const FILTER_ROLE_ITEMS = [
  { value: "all", label: "All 12 Roles" },
  ...USER_ROLES.map((role) => ({
    value: role,
    label: ROLE_METADATA[role].label,
  })),
]

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

export function ProfilesManager() {
  const { data: session } = useSession()
  const isAdmin =
    (session?.user as { role?: string } | undefined)?.role === "admin"
  const [profiles, setProfiles] = React.useState<ProfileRecord[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [isUploadingAvatar, setIsUploadingAvatar] = React.useState(false)
  const submitLockRef = React.useRef(false)
  const [error, setError] = React.useState<string | null>(null)
  const [setupRequired, setSetupRequired] = React.useState(false)
  const [roleFilter, setRoleFilter] = React.useState<string>("all")

  // Create dialog state
  const [isAddOpen, setIsAddOpen] = React.useState(false)
  const [name, setName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [image, setImage] = React.useState("")
  const [diceBearStyle, setDiceBearStyle] =
    React.useState<DiceBearStyle>("initials")
  const [phone, setPhone] = React.useState("")
  const [role, setRole] = React.useState<UserRole>("labour")
  const [linkedEntityId, setLinkedEntityId] = React.useState("")
  const [formError, setFormError] = React.useState<string | null>(null)

  // Edit dialog state
  const [editingProfile, setEditingProfile] =
    React.useState<ProfileRecord | null>(null)
  const [editName, setEditName] = React.useState("")
  const [editEmail, setEditEmail] = React.useState("")
  const [editImage, setEditImage] = React.useState("")
  const [editDiceBearStyle, setEditDiceBearStyle] =
    React.useState<DiceBearStyle>("initials")
  const [editPhone, setEditPhone] = React.useState("")
  const [editRole, setEditRole] = React.useState<UserRole>("labour")
  const [editLinkedEntityId, setEditLinkedEntityId] = React.useState("")
  const [editIsActive, setEditIsActive] = React.useState(true)

  const { startUpload } = useUploadThing("profileAvatar", {
    onUploadError: (err) => {
      setFormError(err.message || "Avatar upload failed.")
      setIsUploadingAvatar(false)
    },
  })

  async function handleAvatarFileSelect(
    file: File | undefined,
    target: "add" | "edit"
  ) {
    if (!file || !isAdmin) return
    setFormError(null)
    setIsUploadingAvatar(true)
    try {
      const res = await startUpload([file])
      const uploadedUrl = res?.[0]?.ufsUrl ?? res?.[0]?.url
      if (uploadedUrl) {
        if (target === "add") {
          setImage(uploadedUrl)
        } else {
          setEditImage(uploadedUrl)
        }
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Avatar upload failed.")
    } finally {
      setIsUploadingAvatar(false)
    }
  }

  // Delete confirmation state
  const [deletingProfile, setDeletingProfile] =
    React.useState<ProfileRecord | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false

    async function loadProfiles() {
      try {
        const response = await fetch("/api/profiles")
        const data = (await response.json()) as {
          profiles?: ProfileRecord[]
          error?: string
          setupRequired?: boolean
        }

        if (cancelled) return

        if (!response.ok) {
          setSetupRequired(Boolean(data.setupRequired))
          setError(data.error ?? "Failed to load profiles.")
          return
        }

        setSetupRequired(false)
        setProfiles(data.profiles ?? [])
      } catch {
        if (!cancelled) {
          setError("Network error while loading profiles.")
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadProfiles()
    return () => {
      cancelled = true
    }
  }, [])

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLockRef.current || isSubmitting) return
    setFormError(null)

    if (!name.trim()) {
      setFormError("Full name is required.")
      return
    }
    if (!email.trim() || !email.includes("@")) {
      setFormError("A valid email address is required.")
      return
    }

    submitLockRef.current = true
    setIsSubmitting(true)
    try {
      const response = await fetch("/api/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          image: image.trim() || null,
          phone: phone.trim() || null,
          role,
          linkedEntityId: linkedEntityId.trim() || null,
          isActive: true,
        }),
      })
      const data = (await response.json()) as {
        profile?: ProfileRecord
        error?: string
      }

      if (!response.ok || !data.profile) {
        setFormError(data.error ?? "Could not create profile.")
        return
      }

      setProfiles((prev) => [data.profile!, ...prev])
      setName("")
      setEmail("")
      setImage("")
      setPhone("")
      setLinkedEntityId("")
      setIsAddOpen(false)
    } catch {
      setFormError("Failed to create profile.")
    } finally {
      submitLockRef.current = false
      setIsSubmitting(false)
    }
  }

  function openEditDialog(profile: ProfileRecord) {
    setFormError(null)
    setEditingProfile(profile)
    setEditName(profile.name)
    setEditEmail(profile.email)
    setEditImage(profile.image ?? "")
    setEditPhone(profile.phone ?? "")
    setEditRole(profile.role)
    setEditLinkedEntityId(profile.linkedEntityId ?? "")
    setEditIsActive(profile.isActive)
  }

  async function handleUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingProfile || submitLockRef.current || isSubmitting) return

    submitLockRef.current = true
    setIsSubmitting(true)
    try {
      const response = await fetch("/api/profiles", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingProfile.id,
          name: editName.trim(),
          email: editEmail.trim(),
          image: editImage.trim() || null,
          phone: editPhone.trim() || null,
          role: editRole,
          linkedEntityId: editLinkedEntityId.trim() || null,
          isActive: editIsActive,
        }),
      })
      const data = (await response.json()) as {
        profile?: ProfileRecord
        error?: string
      }

      if (!response.ok || !data.profile) {
        setError(data.error ?? "Failed to update profile.")
        return
      }

      setProfiles((prev) =>
        prev.map((item) => (item.id === data.profile!.id ? data.profile! : item))
      )
      setEditingProfile(null)
    } catch {
      setError("Failed to update profile.")
    } finally {
      submitLockRef.current = false
      setIsSubmitting(false)
    }
  }

  async function confirmDelete() {
    if (!deletingProfile) return

    setIsDeleting(true)
    try {
      const response = await fetch(
        `/api/profiles?id=${encodeURIComponent(deletingProfile.id)}`,
        { method: "DELETE" }
      )
      if (!response.ok) {
        const data = (await response.json()) as { error?: string }
        setError(data.error ?? "Failed to delete profile.")
        return
      }

      setProfiles((prev) =>
        prev.filter((item) => item.id !== deletingProfile.id)
      )
      setDeletingProfile(null)
    } catch {
      setError("Failed to delete profile.")
    } finally {
      setIsDeleting(false)
    }
  }

  async function handleBulkDelete(rowsToDelete: ProfileRecord[]) {
    const ids = rowsToDelete.map((r) => r.id)
    const results = await Promise.all(
      ids.map((id) =>
        fetch(`/api/profiles?id=${encodeURIComponent(id)}`, {
          method: "DELETE",
        })
      )
    )
    const deletedIds = new Set(ids.filter((_, idx) => results[idx]?.ok))
    if (deletedIds.size > 0) {
      setProfiles((prev) => prev.filter((p) => !deletedIds.has(p.id)))
    }
  }

  const filteredProfiles =
    roleFilter === "all"
      ? profiles
      : profiles.filter((p) => p.role === roleFilter)

  const activeCount = profiles.filter((p) => p.isActive).length
  const adminTierCount = profiles.filter(
    (p) => getRoleMetadata(p.role).isAdminTier
  ).length

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant={setupRequired ? "default" : "destructive"}>
          <AlertCircleIcon />
          <AlertTitle>
            {setupRequired
              ? "User table setup required"
              : "Could not load profiles"}
          </AlertTitle>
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
                <span>Total Profiles</span>
                <UsersIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{profiles.length} Accounts</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {activeCount} active across 12 RBAC roles
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Admin Tier</span>
                <ShieldCheckIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>{adminTierCount} Admins</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Super admin &amp; 4 vertical admin roles
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                <span>Field &amp; Partner Roles</span>
                <UserCheckIcon className="text-muted-foreground" />
              </CardDescription>
              <CardTitle>
                {profiles.length - adminTierCount} Operators
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Labour, mason, driver, dealer, affiliate &amp; factory
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="profiles" className="flex flex-col gap-4">
        <TabsList className="grid h-auto w-full grid-cols-2 sm:inline-flex sm:h-8 sm:w-fit">
          <TabsTrigger value="profiles" className="min-w-0 px-2 py-1.5 sm:px-3">
            <UsersIcon className="hidden sm:block" />
            <span className="truncate">Profiles ({profiles.length})</span>
          </TabsTrigger>
          <TabsTrigger value="matrix" className="min-w-0 px-2 py-1.5 sm:px-3">
            <ShieldCheckIcon className="hidden sm:block" />
            <span className="truncate">Roles &amp; Access (12)</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profiles" className="flex flex-col gap-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>User Profiles</CardTitle>
                <CardDescription>
                  Manage user accounts, assigned roles, and active access.
                </CardDescription>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1 sm:w-52 sm:flex-none">
                  <Select
                    items={FILTER_ROLE_ITEMS}
                    value={roleFilter}
                    onValueChange={(value) => setRoleFilter(value ?? "all")}
                  >
                    <SelectTrigger
                      aria-label="Filter by role"
                      className="w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {FILTER_ROLE_ITEMS.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  type="button"
                  disabled={isLoading || setupRequired}
                  className="shrink-0"
                  onClick={() => {
                    setFormError(null)
                    setIsAddOpen(true)
                  }}
                >
                  <PlusIcon data-icon="inline-start" />
                  Add Profile
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton columns={5} rows={4} />
              ) : filteredProfiles.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <UsersIcon />
                    </EmptyMedia>
                    <EmptyTitle>No profiles found</EmptyTitle>
                    <EmptyDescription>
                      Add a user profile above or switch the role filter.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <DataTable
                  data={filteredProfiles}
                  getRowId={(p) => p.id}
                  getDateValue={(p) => p.createdAt}
                  emptyState={
                    <Empty>
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <UsersIcon />
                        </EmptyMedia>
                        <EmptyTitle>No profiles found</EmptyTitle>
                        <EmptyDescription>
                          Add a user profile above or switch the role filter.
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  }
                  columns={[
                    {
                      id: "user",
                      header: "User",
                      sortValue: (p) => p.name,
                      filterValue: (p) =>
                        `${p.name} ${p.email} ${p.phone ?? ""}`,
                      cell: (profile) => (
                        <div className="flex items-center gap-2.5">
                          <Avatar size="sm">
                            <AvatarImage
                              src={resolveProfileAvatar(
                                profile.image,
                                profile.email || profile.name
                              )}
                              alt={profile.name}
                            />
                            <AvatarFallback>
                              {getInitials(profile.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="truncate font-medium">
                              {profile.name}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">
                              {profile.email}
                              {profile.phone ? ` · ${profile.phone}` : ""}
                            </div>
                          </div>
                        </div>
                      ),
                    },
                    {
                      id: "role",
                      header: "Role",
                      sortValue: (p) => p.role,
                      filterValue: (p) => p.role,
                      cell: (profile) => {
                        const meta = getRoleMetadata(profile.role)
                        return (
                          <Badge
                            variant={meta.isAdminTier ? "info" : "outline"}
                          >
                            {profile.role}
                          </Badge>
                        )
                      },
                    },
                    {
                      id: "vertical",
                      header: "Vertical",
                      sortValue: (p) => getRoleMetadata(p.role).vertical,
                      filterValue: (p) => getRoleMetadata(p.role).vertical,
                      className: "text-xs text-muted-foreground",
                      cell: (profile) => getRoleMetadata(profile.role).vertical,
                    },
                    {
                      id: "status",
                      header: "Status",
                      sortValue: (p) => (p.isActive ? "Active" : "Inactive"),
                      cell: (profile) => (
                        <Badge
                          variant={profile.isActive ? "success" : "secondary"}
                        >
                          {profile.isActive ? "Active" : "Inactive"}
                        </Badge>
                      ),
                    },
                  ]}
                  getViewDetails={(profile) => ({
                    title: profile.name,
                    fields: [
                      { label: "Name", value: profile.name },
                      { label: "Email", value: profile.email },
                      { label: "Phone", value: profile.phone ?? "—" },
                      { label: "Role", value: profile.role },
                      {
                        label: "Vertical",
                        value: getRoleMetadata(profile.role).vertical,
                      },
                      {
                        label: "Status",
                        value: profile.isActive ? "Active" : "Inactive",
                      },
                    ],
                  })}
                  onEdit={(profile) => openEditDialog(profile)}
                  onDelete={(profile) => setDeletingProfile(profile)}
                  onBulkDelete={handleBulkDelete}
                  exportFileName="atl-profiles"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="matrix">
          <Card>
            <CardHeader>
              <CardTitle>Roles &amp; Access Matrix (12 Roles)</CardTitle>
              <CardDescription>
                Authoritative RBAC scopes enforced across API routes and UI
                modules.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                data={USER_ROLES.map((roleKey) => ({
                  roleKey,
                  ...ROLE_METADATA[roleKey],
                  permCount: ROLE_PERMISSIONS[roleKey].length,
                }))}
                getRowId={(r) => r.roleKey}
                searchPlaceholder="Search roles or scope..."
                columns={[
                  {
                    id: "role",
                    header: "Role",
                    sortValue: (r) => r.roleKey,
                    filterValue: (r) => `${r.roleKey} ${r.label}`,
                    cell: (r) => (
                      <Badge variant={r.isAdminTier ? "info" : "outline"}>
                        {r.roleKey}
                      </Badge>
                    ),
                  },
                  {
                    id: "vertical",
                    header: "Vertical",
                    sortValue: (r) => r.vertical,
                    filterValue: (r) => r.vertical,
                    className: "whitespace-nowrap text-xs",
                    cell: (r) => r.vertical,
                  },
                  {
                    id: "scope",
                    header: "Scope",
                    filterValue: (r) => r.scope,
                    className: "min-w-64 text-xs text-muted-foreground",
                    cell: (r) => r.scope,
                  },
                  {
                    id: "perms",
                    header: "Permissions",
                    sortValue: (r) => r.permCount,
                    headerClassName: "text-right",
                    className: "text-right",
                    cell: (r) => <Badge variant="secondary">{r.permCount}</Badge>,
                  },
                ]}
                getViewDetails={(r) => ({
                  title: `${r.label} (${r.roleKey})`,
                  fields: [
                    { label: "Role Key", value: r.roleKey },
                    { label: "Vertical", value: r.vertical },
                    { label: "Permissions", value: String(r.permCount) },
                    { label: "Scope", value: r.scope },
                  ],
                })}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={isAddOpen}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) {
            setIsAddOpen(false)
            setFormError(null)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add User Profile &amp; Role</DialogTitle>
            <DialogDescription>
              Create a user profile and assign one of the 12 RBAC roles.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="flex flex-col gap-4">
            <FieldGroup>
              <Field data-invalid={Boolean(formError) || undefined}>
                <FieldLabel htmlFor="profile-name">Full Name</FieldLabel>
                <Input
                  id="profile-name"
                  placeholder="e.g. Karthik Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>

              <Field data-invalid={Boolean(formError) || undefined}>
                <FieldLabel htmlFor="profile-email">Email</FieldLabel>
                <Input
                  id="profile-email"
                  type="email"
                  placeholder="karthik@atldesk.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="profile-phone">Phone</FieldLabel>
                <Input
                  id="profile-phone"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel>Profile Avatar (DiceBear / UploadThing)</FieldLabel>
                <div className="flex flex-wrap items-center gap-3 rounded-md border p-2.5">
                  <Avatar size="lg">
                    <AvatarImage
                      src={resolveProfileAvatar(
                        image,
                        email || name || "ATL",
                        diceBearStyle
                      )}
                      alt={name || "Avatar preview"}
                    />
                    <AvatarFallback>
                      {getInitials(name || "AT")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <div className="w-32">
                      <Select
                        items={[...DICEBEAR_STYLES]}
                        value={diceBearStyle}
                        onValueChange={(v) => {
                          if (!v) return
                          const style = v as DiceBearStyle
                          setDiceBearStyle(style)
                          setImage(
                            getDiceBearAvatarUrl(
                              email || name || "ATL",
                              style
                            )
                          )
                        }}
                      >
                        <SelectTrigger size="sm" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {DICEBEAR_STYLES.map((s) => (
                              <SelectItem key={s.value} value={s.value}>
                                {s.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setImage(
                          getDiceBearAvatarUrl(
                            `${email || name || "ATL"}-${Date.now()}`,
                            diceBearStyle
                          )
                        )
                      }
                    >
                      <RefreshCwIcon data-icon="inline-start" />
                      DiceBear
                    </Button>
                    {isAdmin ? (
                      <>
                        <input
                          id="add-profile-avatar-file"
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          disabled={isUploadingAvatar}
                          onChange={(e) => {
                            void handleAvatarFileSelect(
                              e.target.files?.[0],
                              "add"
                            )
                            e.target.value = ""
                          }}
                        />
                        <Button
                          nativeButton={false}
                          render={<label htmlFor="add-profile-avatar-file" />}
                          variant="outline"
                          size="sm"
                          className={
                            isUploadingAvatar
                              ? "pointer-events-none opacity-50"
                              : "cursor-pointer"
                          }
                        >
                          <UploadIcon data-icon="inline-start" />
                          {isUploadingAvatar ? "Uploading..." : "Upload"}
                        </Button>
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Real photo upload: Super Admin only.
                      </span>
                    )}
                  </div>
                </div>
              </Field>

              <Field>
                <FieldLabel htmlFor="profile-role">RBAC Role</FieldLabel>
                <Select
                  items={ROLE_SELECT_ITEMS}
                  value={role}
                  onValueChange={(value) => {
                    if (value) setRole(value as UserRole)
                  }}
                >
                  <SelectTrigger id="profile-role" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {ROLE_SELECT_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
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
                onClick={() => setIsAddOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || setupRequired}>
                <PlusIcon data-icon="inline-start" />
                {isSubmitting ? "Adding..." : "Add Profile"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingProfile)}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setEditingProfile(null)
        }}
      >
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Profile &amp; Access</DialogTitle>
            <DialogDescription>
              Update user details, RBAC role, or account active status.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpdate} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="edit-profile-name">Full Name</FieldLabel>
                <Input
                  id="edit-profile-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-profile-email">Email</FieldLabel>
                <Input
                  id="edit-profile-email"
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-profile-phone">Phone</FieldLabel>
                <Input
                  id="edit-profile-phone"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>Profile Avatar (DiceBear / UploadThing)</FieldLabel>
                <div className="flex flex-wrap items-center gap-3 rounded-md border p-2.5">
                  <Avatar size="lg">
                    <AvatarImage
                      src={resolveProfileAvatar(
                        editImage,
                        editEmail || editName || "ATL",
                        editDiceBearStyle
                      )}
                      alt={editName || "Avatar preview"}
                    />
                    <AvatarFallback>
                      {getInitials(editName || "AT")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <div className="w-32">
                      <Select
                        items={[...DICEBEAR_STYLES]}
                        value={editDiceBearStyle}
                        onValueChange={(v) => {
                          if (!v) return
                          const style = v as DiceBearStyle
                          setEditDiceBearStyle(style)
                          setEditImage(
                            getDiceBearAvatarUrl(
                              editEmail || editName || "ATL",
                              style
                            )
                          )
                        }}
                      >
                        <SelectTrigger size="sm" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {DICEBEAR_STYLES.map((s) => (
                              <SelectItem key={s.value} value={s.value}>
                                {s.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setEditImage(
                          getDiceBearAvatarUrl(
                            `${editEmail || editName || "ATL"}-${Date.now()}`,
                            editDiceBearStyle
                          )
                        )
                      }
                    >
                      <RefreshCwIcon data-icon="inline-start" />
                      DiceBear
                    </Button>
                    {isAdmin ? (
                      <>
                        <input
                          id="edit-profile-avatar-file"
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          disabled={isUploadingAvatar}
                          onChange={(e) => {
                            void handleAvatarFileSelect(
                              e.target.files?.[0],
                              "edit"
                            )
                            e.target.value = ""
                          }}
                        />
                        <Button
                          nativeButton={false}
                          render={<label htmlFor="edit-profile-avatar-file" />}
                          variant="outline"
                          size="sm"
                          className={
                            isUploadingAvatar
                              ? "pointer-events-none opacity-50"
                              : "cursor-pointer"
                          }
                        >
                          <UploadIcon data-icon="inline-start" />
                          {isUploadingAvatar ? "Uploading..." : "Upload"}
                        </Button>
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Real photo upload: Super Admin only.
                      </span>
                    )}
                  </div>
                </div>
              </Field>

              <Field>
                <FieldLabel htmlFor="edit-profile-role">RBAC Role</FieldLabel>
                <Select
                  items={ROLE_SELECT_ITEMS}
                  value={editRole}
                  onValueChange={(value) => {
                    if (value) setEditRole(value as UserRole)
                  }}
                >
                  <SelectTrigger id="edit-profile-role" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {ROLE_SELECT_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-profile-entity">
                  Linked Entity ID (optional)
                </FieldLabel>
                <Input
                  id="edit-profile-entity"
                  placeholder="Driver, Dealer, Affiliate, or Factory ID"
                  value={editLinkedEntityId}
                  onChange={(e) => setEditLinkedEntityId(e.target.value)}
                />
              </Field>
              <Field orientation="horizontal" className="justify-between">
                <FieldLabel htmlFor="edit-profile-active">
                  Active Account
                </FieldLabel>
                <Switch
                  id="edit-profile-active"
                  checked={editIsActive}
                  onCheckedChange={setEditIsActive}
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
                onClick={() => setEditingProfile(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Updating..." : "Update"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deletingProfile)}
        onOpenChange={(open) => {
          if (!open) setDeletingProfile(null)
        }}
        title={`Delete ${deletingProfile?.name ?? "profile"}?`}
        description={`This will permanently remove "${deletingProfile?.name ?? ""}" (${deletingProfile?.email ?? ""}) and revoke their access. This action cannot be undone.`}
        isDeleting={isDeleting}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
