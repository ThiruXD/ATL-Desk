"use client"

import { MoonIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/**
 * Toggles between light and dark color schemes using `next-themes`,
 * enhanced with the View Transitions API and a Base UI Tooltip.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()

  function handleToggle() {
    const nextTheme = resolvedTheme === "dark" ? "light" : "dark"
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    if (!document.startViewTransition || prefersReducedMotion) {
      setTheme(nextTheme)
      return
    }

    document.startViewTransition(() => {
      setTheme(nextTheme)
    })
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Toggle light and dark theme"
            onClick={handleToggle}
          />
        }
      >
        <SunIcon className="hidden transition-transform duration-200 dark:block" />
        <MoonIcon className="block transition-transform duration-200 dark:hidden" />
      </TooltipTrigger>
      <TooltipContent>Toggle theme (D)</TooltipContent>
    </Tooltip>
  )
}
