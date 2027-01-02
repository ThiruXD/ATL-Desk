"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  KeyRoundIcon,
  LogInIcon,
  PlusIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
  UploadIcon,
  UserCheckIcon,
  UsersIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { FlippableAvatar } from "@/components/ui/flippable-avatar"
import { useSession } from "@/lib/auth-client"
import {
  DICEBEAR_STYLES,
  DICEBEAR_VARIANT_SEEDS,
  type DiceBearStyle,
  downloadProfileImage,
  getDiceBearAvatarUrl,
  isDiceBearUrl,
} from "@/lib/avatar"
import { formatDisplayDate } from "@/lib/utils"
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
  const router = useRouter()
  const { data: session } = useSession()
  const currentUser = session?.user as
    | { id?: string; role?: string }
    | undefined
  const isAdmin = currentUser?.role === "admin"
  const [loggingInAsId, setLoggingInAsId] = React.useState<string | null>(null)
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
  const [dicebearUrl, setDicebearUrl] = React.useState("")
  const [diceBearStyle, setDiceBearStyle] =
    React.useState<DiceBearStyle>("initials")
  const [phone, setPhone] = React.useState("")
  const [address, setAddress] = React.useState("")
  const [role, setRole] = React.useState<UserRole>("labour")
  const [joinedDate, setJoinedDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  )
  const [aadharNumber, setAadharNumber] = React.useState("")
  const [labourManagerId, setLabourManagerId] = React.useState("")
  const [linkedEntityId, setLinkedEntityId] = React.useState("")
  const [formError, setFormError] = React.useState<string | null>(null)

  // Edit dialog state
  const [editingProfile, setEditingProfile] =
    React.useState<ProfileRecord | null>(null)
  const [editName, setEditName] = React.useState("")
  const [editEmail, setEditEmail] = React.useState("")
  const [editImage, setEditImage] = React.useState("")
  const [editDicebearUrl, setEditDicebearUrl] = React.useState("")
  const [editDiceBearStyle, setEditDiceBearStyle] =
    React.useState<DiceBearStyle>("initials")
  const [editPhone, setEditPhone] = React.useState("")
  const [editAddress, setEditAddress] = React.useState("")
  const [editRole, setEditRole] = React.useState<UserRole>("labour")
  const [editJoinedDate, setEditJoinedDate] = React.useState("")
  const [editAadharNumber, setEditAadharNumber] = React.useState("")
  const [editLabourManagerId, setEditLabourManagerId] = React.useState("")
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

  // Avatar configurator popup state
  const [avatarConfigTarget, setAvatarConfigTarget] = React.useState<
    "add" | "edit" | null
  >(null)
  const [selectedAvatarStyle, setSelectedAvatarStyle] =
    React.useState<DiceBearStyle | null>(null)
  const [stylePage, setStylePage] = React.useState(1)
  const [avatarPage, setAvatarPage] = React.useState(1)

  // Delete confirmation state
  const [deletingProfile, setDeletingProfile] =
    React.useState<ProfileRecord | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [sendingResetId, setSendingResetId] = React.useState<string | null>(
    null
  )
  const [resetNotice, setResetNotice] = React.useState<string | null>(null)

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
          image: isAdmin ? image.trim() || null : null,
          dicebearUrl: dicebearUrl.trim() || null,
          phone: phone.trim() || null,
          address: address.trim() || null,
          joinedDate:
            role === "labour" || role === "labour_manager" ? joinedDate : null,
          aadharNumber:
            role === "labour"
              ? aadharNumber.replace(/[\s-]/g, "").trim()
              : null,
          labourManagerId: role === "labour" ? labourManagerId || null : null,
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
      setDicebearUrl("")
      setPhone("")
      setAddress("")
      setJoinedDate(new Date().toISOString().slice(0, 10))
      setAadharNumber("")
      setLabourManagerId("")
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
    setEditDicebearUrl(profile.dicebearUrl ?? "")
    setEditPhone(profile.phone ?? "")
    setEditAddress(profile.address ?? "")
    setEditRole(profile.role)
    setEditJoinedDate(
      profile.joinedDate ?? new Date().toISOString().slice(0, 10)
    )
    setEditAadharNumber(profile.aadharNumber ?? "")
    setEditLabourManagerId(profile.labourManagerId ?? "")
    setEditLinkedEntityId(profile.linkedEntityId ?? "")
    setEditIsActive(profile.isActive)
  }

  async function handleUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingProfile || submitLockRef.current || isSubmitting) return
    setFormError(null)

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
          image: isAdmin ? editImage.trim() || null : editingProfile.image,
          dicebearUrl: editDicebearUrl.trim() || null,
          phone: editPhone.trim() || null,
          address: editAddress.trim() || null,
          joinedDate:
            editRole === "labour" || editRole === "labour_manager"
              ? editJoinedDate
              : null,
          aadharNumber:
            editRole === "labour"
              ? editAadharNumber.replace(/[\s-]/g, "").trim()
              : null,
          labourManagerId:
            editRole === "labour" ? editLabourManagerId || null : null,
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
        setFormError(data.error ?? "Failed to update profile.")
        return
      }

      setProfiles((prev) =>
        prev.map((item) => (item.id === data.profile!.id ? data.profile! : item))
      )
      setEditingProfile(null)
    } catch {
      setFormError("Failed to update profile.")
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

  async function handleSendPasswordReset(profile: ProfileRecord) {
    if (sendingResetId) return
    setError(null)
    setResetNotice(null)
    setSendingResetId(profile.id)
    try {
      const res = await fetch("/api/auth/password-reset-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: profile.email }),
      })
      const result = (await res.json()) as { error?: string }
      if (!res.ok) {
        setError(result.error ?? "Could not send password reset OTP.")
        return
      }
      setResetNotice(
        `6-digit password reset OTP sent to ${profile.name} (${profile.email}).`
      )
    } catch {
      setError("Network error while sending password reset OTP.")
    } finally {
      setSendingResetId(null)
    }
  }

  async function handleLoginAs(profile: ProfileRecord) {
    if (loggingInAsId) return
    setError(null)
    setLoggingInAsId(profile.id)
    try {
      const res = await fetch("/api/profiles/login-as", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: profile.id }),
      })
      const result = (await res.json()) as {
        redirectTo?: string
        error?: string
      }
      if (!res.ok) {
        setError(result.error ?? "Could not log in as this user.")
        setLoggingInAsId(null)
        return
      }
      window.location.href = result.redirectTo || "/"
    } catch {
      setError("Network error while switching user.")
      setLoggingInAsId(null)
    }
  }

  const labourManagerOptions = React.useMemo(
    () =>
      profiles
        .filter((p) => p.role === "labour_manager" && p.isActive)
        .map((p) => ({ value: p.id, label: p.name })),
    [profiles]
  )

  const labourManagerMap = React.useMemo(
    () => new Map(profiles.map((p) => [p.id, p.name])),
    [profiles]
  )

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
      {resetNotice && (
        <Alert>
          <CheckCircle2Icon />
          <AlertTitle>Password Reset Sent</AlertTitle>
          <AlertDescription>{resetNotice}</AlertDescription>
        </Alert>
      )}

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
                          <FlippableAvatar
                            size="sm"
                            image={profile.image}
                            dicebearUrl={profile.dicebearUrl}
                            seed={profile.email || profile.name}
                            name={profile.name}
                            initials={getInitials(profile.name)}
                          />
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
                      { label: "Address", value: profile.address ?? "—" },
                      { label: "Role", value: profile.role },
                      ...(profile.role === "labour" ||
                      profile.role === "labour_manager"
                        ? [
                            {
                              label: "Joined Date",
                              value: formatDisplayDate(profile.joinedDate),
                            },
                          ]
                        : []),
                      ...(profile.role === "labour"
                        ? [
                            {
                              label: "Aadhar Number",
                              value: profile.aadharNumber ?? "—",
                            },
                            {
                              label: "Labour Manager",
                              value:
                                labourManagerMap.get(
                                  profile.labourManagerId ?? ""
                                ) ?? "—",
                            },
                          ]
                        : []),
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
                  onView={(profile) => {
                    if (profile.role === "labour") {
                      router.push(`/labour?labourId=${profile.id}`)
                      return true
                    }
                    return false
                  }}
                  onEdit={(profile) => openEditDialog(profile)}
                  extraActions={(profile) => [
                    ...(isAdmin && profile.id !== currentUser?.id
                      ? [
                          {
                            label:
                              loggingInAsId === profile.id
                                ? "Logging in..."
                                : "Login As",
                            icon: <LogInIcon />,
                            onClick: () => void handleLoginAs(profile),
                          },
                        ]
                      : []),
                    ...(profile.image?.trim() && !isDiceBearUrl(profile.image)
                      ? [
                          {
                            label: "Download Photo",
                            icon: <DownloadIcon />,
                            onClick: () =>
                              void downloadProfileImage(
                                profile.image!,
                                profile.name
                              ),
                          },
                        ]
                      : []),
                    {
                      label:
                        sendingResetId === profile.id
                          ? "Sending Reset..."
                          : "Reset Password",
                      icon: <KeyRoundIcon />,
                      onClick: () => void handleSendPasswordReset(profile),
                    },
                  ]}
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
                <FieldLabel htmlFor="profile-address">Address</FieldLabel>
                <Input
                  id="profile-address"
                  placeholder="Street, City, State"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel>Profile Avatar (DiceBear / UploadThing)</FieldLabel>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-2.5">
                  <div className="flex items-center gap-3">
                    <FlippableAvatar
                      size="lg"
                      image={image}
                      dicebearUrl={dicebearUrl}
                      seed={email || name || "ATL"}
                      name={name || "Avatar preview"}
                      initials={getInitials(name || "AT")}
                    />
                    <div className="text-xs text-muted-foreground">
                      <div className="font-medium text-foreground">
                        {image ? "Real Photo + DiceBear" : "DiceBear Avatar"}
                      </div>
                      <div>Style: {diceBearStyle}</div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedAvatarStyle(null)
                      setStylePage(1)
                      setAvatarPage(1)
                      setAvatarConfigTarget("add")
                    }}
                  >
                    <SlidersHorizontalIcon data-icon="inline-start" />
                    Configure Avatar
                  </Button>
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

              {(role === "labour" || role === "labour_manager") && (
                <Field>
                  <FieldLabel htmlFor="profile-joined-date">
                    Joined Date
                  </FieldLabel>
                  <Input
                    id="profile-joined-date"
                    type="date"
                    value={joinedDate}
                    onChange={(e) => setJoinedDate(e.target.value)}
                    required
                  />
                </Field>
              )}

              {role === "labour" && (
                <>
                  <Field>
                    <FieldLabel htmlFor="profile-aadhar">
                      Aadhar Number
                    </FieldLabel>
                    <Input
                      id="profile-aadhar"
                      inputMode="numeric"
                      maxLength={14}
                      placeholder="12-digit Aadhar number"
                      value={aadharNumber}
                      onChange={(e) => setAadharNumber(e.target.value)}
                      required
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="profile-labour-manager">
                      Labour Manager
                    </FieldLabel>
                    {labourManagerOptions.length > 0 ? (
                      <Select
                        items={[
                          { value: null, label: "Select labour manager" },
                          ...labourManagerOptions,
                        ]}
                        value={labourManagerId || null}
                        onValueChange={(v) => setLabourManagerId(v ?? "")}
                      >
                        <SelectTrigger
                          id="profile-labour-manager"
                          className="w-full"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {labourManagerOptions.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    ) : (
                      <p className="text-xs text-destructive">
                        No active Labour Manager profiles found. Add a Labour
                        Manager first.
                      </p>
                    )}
                  </Field>
                </>
              )}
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
                <FieldLabel htmlFor="edit-profile-address">Address</FieldLabel>
                <Input
                  id="edit-profile-address"
                  placeholder="Street, City, State"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>Profile Avatar (DiceBear / UploadThing)</FieldLabel>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-2.5">
                  <div className="flex items-center gap-3">
                    <FlippableAvatar
                      size="lg"
                      image={editImage}
                      dicebearUrl={editDicebearUrl}
                      seed={editEmail || editName || "ATL"}
                      name={editName || "Avatar preview"}
                      initials={getInitials(editName || "AT")}
                    />
                    <div className="text-xs text-muted-foreground">
                      <div className="font-medium text-foreground">
                        {editImage
                          ? "Real Photo + DiceBear"
                          : "DiceBear Avatar"}
                      </div>
                      <div>Style: {editDiceBearStyle}</div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedAvatarStyle(null)
                      setStylePage(1)
                      setAvatarPage(1)
                      setAvatarConfigTarget("edit")
                    }}
                  >
                    <SlidersHorizontalIcon data-icon="inline-start" />
                    Configure Avatar
                  </Button>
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
              {(editRole === "labour" || editRole === "labour_manager") && (
                <Field>
                  <FieldLabel htmlFor="edit-profile-joined-date">
                    Joined Date
                  </FieldLabel>
                  <Input
                    id="edit-profile-joined-date"
                    type="date"
                    value={editJoinedDate}
                    onChange={(e) => setEditJoinedDate(e.target.value)}
                    required
                  />
                </Field>
              )}
              {editRole === "labour" && (
                <>
                  <Field>
                    <FieldLabel htmlFor="edit-profile-aadhar">
                      Aadhar Number
                    </FieldLabel>
                    <Input
                      id="edit-profile-aadhar"
                      inputMode="numeric"
                      maxLength={14}
                      placeholder="12-digit Aadhar number"
                      value={editAadharNumber}
                      onChange={(e) => setEditAadharNumber(e.target.value)}
                      required
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="edit-profile-labour-manager">
                      Labour Manager
                    </FieldLabel>
                    {labourManagerOptions.length > 0 ? (
                      <Select
                        items={[
                          { value: null, label: "Select labour manager" },
                          ...labourManagerOptions,
                        ]}
                        value={editLabourManagerId || null}
                        onValueChange={(v) => setEditLabourManagerId(v ?? "")}
                      >
                        <SelectTrigger
                          id="edit-profile-labour-manager"
                          className="w-full"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {labourManagerOptions.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    ) : (
                      <p className="text-xs text-destructive">
                        No active Labour Manager profiles found. Add a Labour
                        Manager first.
                      </p>
                    )}
                  </Field>
                </>
              )}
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

      <Dialog
        open={Boolean(avatarConfigTarget)}
        onOpenChange={(open) => {
          if (!open && !isUploadingAvatar) {
            setSelectedAvatarStyle(null)
            setAvatarConfigTarget(null)
          }
        }}
      >
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Configure Profile Avatar</DialogTitle>
            <DialogDescription>
              Pick a DiceBear style to browse its avatars, or upload a real
              photo (Super Admin only).
            </DialogDescription>
          </DialogHeader>

          {avatarConfigTarget && (() => {
            const isEditTarget = avatarConfigTarget === "edit"
            const currentImage = isEditTarget ? editImage : image
            const currentDicebear = isEditTarget ? editDicebearUrl : dicebearUrl
            const currentStyle = isEditTarget
              ? editDiceBearStyle
              : diceBearStyle
            const currentName = isEditTarget ? editName : name
            const currentEmail = isEditTarget ? editEmail : email
            const baseSeed = currentEmail || currentName || "ATL"

            const applyDicebearUrl = (style: DiceBearStyle, url: string) => {
              if (isEditTarget) {
                setEditDiceBearStyle(style)
                setEditDicebearUrl(url)
              } else {
                setDiceBearStyle(style)
                setDicebearUrl(url)
              }
            }

            return (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3 rounded-md border p-3">
                  <div className="flex items-center gap-3">
                    <FlippableAvatar
                      size="lg"
                      image={currentImage}
                      dicebearUrl={currentDicebear}
                      seed={baseSeed}
                      name={currentName || "Avatar"}
                      initials={getInitials(currentName || "AT")}
                    />
                    <div className="text-xs">
                      <div className="font-medium">Live Flip Preview</div>
                      <div className="text-muted-foreground">
                        {currentImage
                          ? "Flips between Real Photo & DiceBear"
                          : "DiceBear Avatar (click to flip)"}
                      </div>
                    </div>
                  </div>
                </div>

                {selectedAvatarStyle ? (
                  <Field>
                    <div className="flex items-center justify-between">
                      <FieldLabel>
                        {DICEBEAR_STYLES.find(
                          (s) => s.value === selectedAvatarStyle
                        )?.label ?? selectedAvatarStyle}{" "}
                        Avatars
                      </FieldLabel>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setSelectedAvatarStyle(null)}
                      >
                        <ArrowLeftIcon data-icon="inline-start" />
                        All Styles
                      </Button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {DICEBEAR_VARIANT_SEEDS.map((variantSeed) => {
                        const url = getDiceBearAvatarUrl(
                          `${baseSeed}-p${avatarPage}-${variantSeed}`,
                          selectedAvatarStyle
                        )
                        const isSelected = currentDicebear === url
                        return (
                          <button
                            key={variantSeed}
                            type="button"
                            onClick={() =>
                              applyDicebearUrl(selectedAvatarStyle, url)
                            }
                            className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-md border p-2 text-xs transition-colors hover:bg-muted/50 ${
                              isSelected
                                ? "border-primary bg-muted font-medium"
                                : ""
                            }`}
                          >
                            <Avatar size="lg">
                              <AvatarImage src={url} alt={variantSeed} />
                              <AvatarFallback>
                                {variantSeed.slice(0, 2)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="truncate text-[11px] text-muted-foreground">
                              {variantSeed}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                    <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                      <span>Page {avatarPage} of 5</span>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-label="Previous avatars page"
                          disabled={avatarPage <= 1}
                          onClick={() =>
                            setAvatarPage((p) => Math.max(1, p - 1))
                          }
                        >
                          <ChevronLeftIcon />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-label="Next avatars page"
                          disabled={avatarPage >= 5}
                          onClick={() =>
                            setAvatarPage((p) => Math.min(5, p + 1))
                          }
                        >
                          <ChevronRightIcon />
                        </Button>
                      </div>
                    </div>
                  </Field>
                ) : (
                  <Field>
                    <FieldLabel>
                      DiceBear Styles ({DICEBEAR_STYLES.length})
                    </FieldLabel>
                    {(() => {
                      const STYLES_PER_PAGE = 15
                      const totalStylePages = Math.max(
                        1,
                        Math.ceil(DICEBEAR_STYLES.length / STYLES_PER_PAGE)
                      )
                      const safeStylePage = Math.min(
                        stylePage,
                        totalStylePages
                      )
                      const pageStyles = DICEBEAR_STYLES.slice(
                        (safeStylePage - 1) * STYLES_PER_PAGE,
                        safeStylePage * STYLES_PER_PAGE
                      )
                      return (
                        <>
                          <div className="grid grid-cols-3 gap-2">
                            {pageStyles.map((style) => {
                              const previewUrl = getDiceBearAvatarUrl(
                                baseSeed,
                                style.value
                              )
                              const isSelected = currentStyle === style.value
                              return (
                                <button
                                  key={style.value}
                                  type="button"
                                  onClick={() => {
                                    setAvatarPage(1)
                                    setSelectedAvatarStyle(style.value)
                                  }}
                                  className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-2 text-left text-xs transition-colors hover:bg-muted/50 ${
                                    isSelected
                                      ? "border-primary bg-muted font-medium"
                                      : ""
                                  }`}
                                >
                                  <Avatar size="sm">
                                    <AvatarImage
                                      src={previewUrl}
                                      alt={style.label}
                                    />
                                    <AvatarFallback>
                                      {style.label.slice(0, 2)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <span className="truncate">
                                    {style.label}
                                  </span>
                                </button>
                              )
                            })}
                          </div>
                          <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                            <span>
                              Page {safeStylePage} of {totalStylePages}
                            </span>
                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                aria-label="Previous styles page"
                                disabled={safeStylePage <= 1}
                                onClick={() =>
                                  setStylePage((p) => Math.max(1, p - 1))
                                }
                              >
                                <ChevronLeftIcon />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                aria-label="Next styles page"
                                disabled={safeStylePage >= totalStylePages}
                                onClick={() =>
                                  setStylePage((p) =>
                                    Math.min(totalStylePages, p + 1)
                                  )
                                }
                              >
                                <ChevronRightIcon />
                              </Button>
                            </div>
                          </div>
                        </>
                      )
                    })()}
                  </Field>
                )}

                <Field>
                  <FieldLabel>Real Photo (UploadThing)</FieldLabel>
                  {isAdmin ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id="config-profile-avatar-file"
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={isUploadingAvatar}
                        onChange={(e) => {
                          void handleAvatarFileSelect(
                            e.target.files?.[0],
                            avatarConfigTarget
                          )
                          e.target.value = ""
                        }}
                      />
                      <Button
                        nativeButton={false}
                        render={<label htmlFor="config-profile-avatar-file" />}
                        variant="outline"
                        size="sm"
                        className={
                          isUploadingAvatar
                            ? "pointer-events-none opacity-50"
                            : "cursor-pointer"
                        }
                      >
                        <UploadIcon data-icon="inline-start" />
                        {isUploadingAvatar
                          ? "Uploading..."
                          : currentImage
                            ? "Replace Photo"
                            : "Upload Real Photo"}
                      </Button>
                      {currentImage && (
                        <>
                          {!isDiceBearUrl(currentImage) && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                void downloadProfileImage(
                                  currentImage,
                                  currentName
                                )
                              }
                            >
                              <DownloadIcon data-icon="inline-start" />
                              Download Photo
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (isEditTarget) {
                                setEditImage("")
                              } else {
                                setImage("")
                              }
                            }}
                          >
                            <Trash2Icon data-icon="inline-start" />
                            Remove Photo
                          </Button>
                        </>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Real photo upload via UploadThing is restricted to Super
                      Admin. You can pick any DiceBear style and avatar above.
                    </p>
                  )}
                </Field>

                {formError && (
                  <FieldDescription className="text-destructive">
                    {formError}
                  </FieldDescription>
                )}
              </div>
            )
          })()}

          <DialogFooter>
            <Button
              type="button"
              disabled={isUploadingAvatar}
              onClick={() => {
                setSelectedAvatarStyle(null)
                setAvatarConfigTarget(null)
              }}
            >
              Done
            </Button>
          </DialogFooter>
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
