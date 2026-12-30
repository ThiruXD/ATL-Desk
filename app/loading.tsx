import { AppShell } from "@/components/dashboard/app-shell"
import { DashboardOverviewSkeleton } from "@/components/ui/skeleton-presets"

export default function DashboardLoading() {
  return (
    <AppShell title="Overview" isLoading>
      <DashboardOverviewSkeleton />
    </AppShell>
  )
}
