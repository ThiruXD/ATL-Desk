"use client"

import { useEffect } from "react"

/**
 * Registers the ATL Desk service worker in production.
 * In development, unregisters any previously installed service worker and clears
 * cached app-shell entries so Next.js HMR and SSR stay in sync.
 */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return
    }

    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          void registration.unregister()
        }
      })
      if ("caches" in window) {
        caches.keys().then((keys) => {
          for (const key of keys) {
            if (key.startsWith("atl-desk-")) {
              void caches.delete(key)
            }
          }
        })
      }
      return
    }

    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
      console.error("Service worker registration failed:", error)
    })
  }, [])

  return null
}
