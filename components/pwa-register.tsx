"use client"

import { useEffect } from "react"

/**
 * Registers the ATL Desk service worker for PWA installability and offline app-shell caching.
 */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return
    }

    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
      console.error("Service worker registration failed:", error)
    })
  }, [])

  return null
}
