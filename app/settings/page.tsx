import { AppShell } from "@/components/dashboard/app-shell"
import { BrickCostsManager } from "@/components/settings/brick-costs-manager"

export default function SettingsPage() {
  return (
    <AppShell title="Settings">
      <BrickCostsManager />
    </AppShell>
  )
}
