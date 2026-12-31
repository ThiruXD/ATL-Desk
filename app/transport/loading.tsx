import { AppShell } from "@/components/dashboard/app-shell"
import { DashboardOverviewSkeleton } from "@/components/ui/skeleton-presets"

export default function TransportLoading() {
  return (
    <AppShell title="Transport" isLoading>
      <DashboardOverviewSkeleton />
    </AppShell>
  )
}
