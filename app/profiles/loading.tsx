import { AppShell } from "@/components/dashboard/app-shell"
import { DashboardOverviewSkeleton } from "@/components/ui/skeleton-presets"

export default function ProfilesLoading() {
  return (
    <AppShell title="Profiles & Access" isLoading>
      <DashboardOverviewSkeleton />
    </AppShell>
  )
}
