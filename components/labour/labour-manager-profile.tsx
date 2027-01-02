"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  CalendarIcon,
  DownloadIcon,
  IdCardIcon,
  MailIcon,
  PhoneIcon,
  ShieldCheckIcon,
  SparklesIcon,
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
import { DiceBearAvatarDialog } from "@/components/ui/dicebear-avatar-dialog"
import { FlippableAvatar } from "@/components/ui/flippable-avatar"
import { CardSkeleton } from "@/components/ui/skeleton-presets"
import { downloadProfileImage } from "@/lib/avatar"
import { getRoleMetadata } from "@/lib/rbac"
import { formatDisplayDate } from "@/lib/utils"

interface ManagerProfile {
  id: string
  name: string
  email: string
  phone: string | null
  image: string | null
  dicebearUrl: string | null
  role: string
  joinedDate: string | null
  aadharNumber: string | null
  isActive: boolean
  createdAt: string
}

function getInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "LM"
  )
}

export function LabourManagerProfile() {
  const [profile, setProfile] = React.useState<ManagerProfile | null>(null)
  const [assignedCount, setAssignedCount] = React.useState(0)
  const [activeCount, setActiveCount] = React.useState(0)
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [avatarDialogOpen, setAvatarDialogOpen] = React.useState(false)
  const [isSavingAvatar, setIsSavingAvatar] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const res = await fetch("/api/labour-portal?scope=profile")
        const data = (await res.json()) as {
          profile?: ManagerProfile
          assignedLaboursCount?: number
          activeLaboursCount?: number
          error?: string
        }
        if (cancelled) return
        if (!res.ok) {
          setError(data.error ?? "Could not load your profile.")
          return
        }
        setProfile(data.profile ?? null)
        setAssignedCount(data.assignedLaboursCount ?? 0)
        setActiveCount(data.activeLaboursCount ?? 0)
      } catch {
        if (!cancelled) {
          setError("Network error while loading your profile.")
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

  const roleMeta = getRoleMetadata(profile?.role)

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Profile</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <>
          <CardSkeleton lines={2} />
          <div className="grid gap-4 sm:grid-cols-2">
            <CardSkeleton lines={3} />
            <CardSkeleton lines={3} />
          </div>
        </>
      ) : (
        profile && (
          <>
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
                        <Badge variant="info">{roleMeta.label}</Badge>
                        <Badge
                          variant={profile.isActive ? "success" : "secondary"}
                        >
                          {profile.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {profile.email}
                        {profile.phone ? ` · ${profile.phone}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setAvatarDialogOpen(true)}
                      >
                        <SparklesIcon data-icon="inline-start" />
                        Edit Avatar
                      </Button>
                      {profile.image?.trim() && (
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
                  </div>
                </div>

                <div className="grid w-full max-w-lg grid-cols-2 gap-4 border-t pt-4 text-xs sm:grid-cols-3 md:w-auto md:max-w-none md:grid-cols-3 md:gap-6 md:border-t-0 md:border-l md:pt-0 md:pl-8">
                  <div>
                    <div className="text-muted-foreground">Assigned Labours</div>
                    <div className="mt-0.5 font-medium">
                      {assignedCount} ({activeCount} Active)
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Joined Date</div>
                    <div className="mt-0.5 font-medium">
                      {formatDisplayDate(profile.joinedDate || profile.createdAt)}
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <div className="text-muted-foreground">Aadhar</div>
                    <div className="mt-0.5 font-mono font-medium">
                      {profile.aadharNumber || "—"}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Personal Details</CardTitle>
                  <CardDescription>
                    Your account and contact information
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 text-sm">
                  <div className="flex items-center justify-between gap-2 border-b pb-2">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <MailIcon className="size-4" />
                      Email
                    </span>
                    <span className="truncate font-medium">{profile.email}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b pb-2">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <PhoneIcon className="size-4" />
                      Phone
                    </span>
                    <span className="font-medium">{profile.phone || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b pb-2">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <IdCardIcon className="size-4" />
                      Aadhar Number
                    </span>
                    <span className="font-mono text-xs font-medium">
                      {profile.aadharNumber || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <CalendarIcon className="size-4" />
                      Joined Date
                    </span>
                    <span className="font-medium">
                      {formatDisplayDate(profile.joinedDate || profile.createdAt)}
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Role &amp; Access</CardTitle>
                  <CardDescription>
                    Your assigned vertical and read-only portal scope
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 text-sm">
                  <div className="flex items-center justify-between gap-2 border-b pb-2">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <ShieldCheckIcon className="size-4" />
                      Role
                    </span>
                    <Badge variant="info">{roleMeta.label}</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b pb-2">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <UsersIcon className="size-4" />
                      Assigned Labours
                    </span>
                    <span className="font-medium">
                      {assignedCount} total · {activeCount} active
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">
                      Access Scope
                    </span>
                    <p className="text-xs leading-relaxed text-foreground">
                      {roleMeta.scope}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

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
          </>
        )
      )}
    </div>
  )
}
