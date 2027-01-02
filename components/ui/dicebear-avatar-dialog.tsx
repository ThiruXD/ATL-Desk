"use client"

import * as React from "react"
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { FlippableAvatar } from "@/components/ui/flippable-avatar"
import {
  DICEBEAR_STYLES,
  DICEBEAR_VARIANT_SEEDS,
  type DiceBearStyle,
  getDiceBearAvatarUrl,
} from "@/lib/avatar"

interface DiceBearAvatarDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  name: string
  seed: string
  image?: string | null
  dicebearUrl: string
  onSave: (newDicebearUrl: string) => Promise<void> | void
  isSaving?: boolean
}

export function DiceBearAvatarDialog({
  open,
  onOpenChange,
  name,
  seed,
  image,
  dicebearUrl,
  onSave,
  isSaving = false,
}: DiceBearAvatarDialogProps) {
  const [draftUrlOverride, setDraftUrlOverride] = React.useState<string | null>(
    null
  )
  const [selectedStyle, setSelectedStyle] =
    React.useState<DiceBearStyle | null>(null)
  const [stylePage, setStylePage] = React.useState(1)
  const [avatarPage, setAvatarPage] = React.useState(1)

  const draftUrl = draftUrlOverride ?? dicebearUrl
  const baseSeed = seed.trim() || name.trim() || "atl-user"
  const currentStyle =
    draftUrl.match(/https:\/\/api\.dicebear\.com\/[^/]+\/([^/]+)\//)?.[1] ||
    "avataaars"

  function resetDraftState() {
    setDraftUrlOverride(null)
    setSelectedStyle(null)
    setStylePage(1)
    setAvatarPage(1)
  }
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "U"

  const STYLES_PER_PAGE = 15
  const totalStylePages = Math.max(
    1,
    Math.ceil(DICEBEAR_STYLES.length / STYLES_PER_PAGE)
  )
  const safeStylePage = Math.min(stylePage, totalStylePages)
  const pageStyles = DICEBEAR_STYLES.slice(
    (safeStylePage - 1) * STYLES_PER_PAGE,
    safeStylePage * STYLES_PER_PAGE
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSaving) {
          resetDraftState()
          onOpenChange(false)
        } else if (nextOpen) {
          resetDraftState()
          onOpenChange(true)
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit DiceBear Avatar</DialogTitle>
          <DialogDescription>
            Choose any DiceBear style and avatar variant for your profile.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/20 p-3">
            <div className="flex items-center gap-3">
              <FlippableAvatar
                size="lg"
                image={image}
                dicebearUrl={draftUrl}
                seed={baseSeed}
                name={name}
                initials={initials}
              />
              <div className="text-xs">
                <div className="font-medium">Live Preview</div>
                <div className="text-muted-foreground">
                  {image
                    ? "Flips between Real Photo & DiceBear"
                    : "DiceBear Avatar (click to flip)"}
                </div>
              </div>
            </div>
          </div>

          {selectedStyle ? (
            <Field>
              <div className="flex items-center justify-between">
                <FieldLabel>
                  {DICEBEAR_STYLES.find((s) => s.value === selectedStyle)
                    ?.label ?? selectedStyle}{" "}
                  Avatars
                </FieldLabel>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setSelectedStyle(null)}
                >
                  <ArrowLeftIcon data-icon="inline-start" />
                  All Styles
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {DICEBEAR_VARIANT_SEEDS.map((variantSeed) => {
                  const url = getDiceBearAvatarUrl(
                    `${baseSeed}-p${avatarPage}-${variantSeed}`,
                    selectedStyle
                  )
                  const isSelected = draftUrl === url
                  return (
                    <button
                      key={variantSeed}
                      type="button"
                      onClick={() => setDraftUrlOverride(url)}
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
                    onClick={() => setAvatarPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeftIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Next avatars page"
                    disabled={avatarPage >= 5}
                    onClick={() => setAvatarPage((p) => Math.min(5, p + 1))}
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
              <div className="grid grid-cols-3 gap-2">
                {pageStyles.map((style) => {
                  const previewUrl = getDiceBearAvatarUrl(baseSeed, style.value)
                  const isSelected = currentStyle === style.value
                  return (
                    <button
                      key={style.value}
                      type="button"
                      onClick={() => {
                        setAvatarPage(1)
                        setSelectedStyle(style.value)
                      }}
                      className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-2 text-left text-xs transition-colors hover:bg-muted/50 ${
                        isSelected
                          ? "border-primary bg-muted font-medium"
                          : ""
                      }`}
                    >
                      <Avatar size="sm">
                        <AvatarImage src={previewUrl} alt={style.label} />
                        <AvatarFallback>
                          {style.label.slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate">{style.label}</span>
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
                    onClick={() => setStylePage((p) => Math.max(1, p - 1))}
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
                      setStylePage((p) => Math.min(totalStylePages, p + 1))
                    }
                  >
                    <ChevronRightIcon />
                  </Button>
                </div>
              </div>
            </Field>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => {
              resetDraftState()
              onOpenChange(false)
            }}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={isSaving}
            onClick={async () => {
              await onSave(draftUrl)
              resetDraftState()
            }}
          >
            {isSaving ? "Saving..." : "Save Avatar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
