import { AppShell } from "@/components/dashboard/app-shell"
import { DashboardOverviewSkeleton } from "@/components/ui/skeleton-presets"

export default function ConstructionLoading() {
  return (
    <AppShell title="Construction" isLoading>
      <DashboardOverviewSkeleton />
    </AppShell>
  )
}
