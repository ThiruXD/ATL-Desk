import Image from "next/image"

import { cn } from "@/lib/utils"

interface BrandLogoProps {
  size?: number
  className?: string
  variant?: "adaptive" | "mark"
}

/**
 * Renders the ATL Desk brand logo, switching cleanly between light and dark
 * theme assets via CSS (`dark:hidden` / `dark:block`).
 */
export function BrandLogo({
  size = 32,
  className,
  variant = "adaptive",
}: BrandLogoProps) {
  if (variant === "mark") {
    return (
      <Image
        src="/logos/atl-logo-mark.png"
        alt="ATL Desk logo"
        width={size}
        height={size}
        priority
        className={cn("shrink-0 rounded-lg object-contain", className)}
      />
    )
  }

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg",
        className
      )}
      style={{ width: size, height: size }}
    >
      <Image
        src="/logos/atl-logo-light.png"
        alt="ATL Desk logo"
        width={size}
        height={size}
        priority
        className="block size-full object-contain dark:hidden"
      />
      <Image
        src="/logos/atl-logo-dark.png"
        alt="ATL Desk logo"
        width={size}
        height={size}
        priority
        className="hidden size-full object-contain dark:block"
      />
    </span>
  )
}
