"use client"

import * as React from "react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getDiceBearAvatarUrl, isDiceBearUrl } from "@/lib/avatar"
import { cn } from "@/lib/utils"

interface FlippableAvatarProps {
  image?: string | null
  dicebearUrl?: string | null
  seed: string
  name: string
  initials: string
  size?: "sm" | "default" | "lg" | "xl" | "2xl"
  className?: string
  autoFlip?: boolean
  autoFlipIntervalMs?: number
}

/**
 * 3D-flippable profile avatar supporting both manual click/tap flip and
 * automatic periodic flip between the user's real uploaded photo (UploadThing)
 * and their customizable DiceBear avatar.
 */
export function FlippableAvatar({
  image,
  dicebearUrl,
  seed,
  name,
  initials,
  size = "default",
  className,
  autoFlip = true,
  autoFlipIntervalMs = 4000,
}: FlippableAvatarProps) {
  const [flipped, setFlipped] = React.useState(false)
  const [isPaused, setIsPaused] = React.useState(false)

  const trimmedImage = image?.trim() || null
  const hasRealPhoto = Boolean(trimmedImage && !isDiceBearUrl(trimmedImage))
  const resolvedDiceBear =
    dicebearUrl?.trim() ||
    (trimmedImage && isDiceBearUrl(trimmedImage)
      ? trimmedImage
      : getDiceBearAvatarUrl(seed, "initials"))
  const altDiceBear = getDiceBearAvatarUrl(seed, "thumbs")

  const frontSrc = hasRealPhoto ? trimmedImage! : resolvedDiceBear
  const backSrc = hasRealPhoto ? resolvedDiceBear : altDiceBear

  React.useEffect(() => {
    if (!autoFlip || isPaused) return
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return
    }
    const timer = window.setInterval(() => {
      setFlipped((prev) => !prev)
    }, autoFlipIntervalMs)
    return () => window.clearInterval(timer)
  }, [autoFlip, isPaused, autoFlipIntervalMs])

  const sizeClass =
    size === "2xl"
      ? "size-28 sm:size-32"
      : size === "xl"
        ? "size-20"
        : size === "lg"
          ? "size-10"
          : size === "sm"
            ? "size-6"
            : "size-8"
  const avatarSize =
    size === "2xl" || size === "xl" ? "full" : size

  return (
    <span
      role="button"
      tabIndex={0}
      title={
        hasRealPhoto
          ? "Click to flip between real photo & DiceBear avatar"
          : "Click to flip DiceBear avatar"
      }
      aria-label={`Flip avatar for ${name}`}
      aria-pressed={flipped}
      onClick={(e) => {
        e.stopPropagation()
        setFlipped((prev) => !prev)
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          e.stopPropagation()
          setFlipped((prev) => !prev)
        }
      }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      style={{ perspective: "600px" }}
      className={cn(
        "group/flip relative inline-block shrink-0 cursor-pointer select-none",
        sizeClass,
        className
      )}
    >
      <span
        style={{
          transformStyle: "preserve-3d",
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
        className="relative block size-full transition-transform duration-500 ease-out motion-reduce:transition-none"
      >
        <span
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            transform: "rotateY(0deg)",
          }}
          className="absolute inset-0 block"
        >
          <Avatar size={avatarSize} className="size-full text-xl">
            <AvatarImage src={frontSrc} alt={name} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        </span>
        <span
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
          }}
          className="absolute inset-0 block"
        >
          <Avatar size={avatarSize} className="size-full text-xl">
            <AvatarImage src={backSrc} alt={`${name} DiceBear`} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        </span>
      </span>
    </span>
  )
}
