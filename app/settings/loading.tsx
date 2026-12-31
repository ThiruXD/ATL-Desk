import { AppShell } from "@/components/dashboard/app-shell"
import { DashboardOverviewSkeleton } from "@/components/ui/skeleton-presets"

export default function SettingsLoading() {
  return (
    <AppShell title="Settings" isLoading>
      <DashboardOverviewSkeleton />
    </AppShell>
  )
}
