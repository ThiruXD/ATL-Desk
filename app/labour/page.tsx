import { Suspense } from "react"

import { AppShell } from "@/components/dashboard/app-shell"
import { LabourPortal } from "@/components/labour/labour-portal"

export default function LabourPortalPage() {
  return (
    <AppShell title="Labour Portal">
      <Suspense fallback={null}>
        <LabourPortal />
      </Suspense>
    </AppShell>
  )
}
