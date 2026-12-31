import { AppShell } from "@/components/dashboard/app-shell"
import { DashboardOverviewSkeleton } from "@/components/ui/skeleton-presets"

export default function ManufacturingLoading() {
  return (
    <AppShell title="Manufacturing" isLoading>
      <DashboardOverviewSkeleton />
    </AppShell>
  )
}
