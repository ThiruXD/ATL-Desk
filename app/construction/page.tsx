import { AppShell } from "@/components/dashboard/app-shell"
import { ConstructionManager } from "@/components/construction/construction-manager"

export default function ConstructionPage() {
  return (
    <AppShell title="Construction">
      <ConstructionManager />
    </AppShell>
  )
}
