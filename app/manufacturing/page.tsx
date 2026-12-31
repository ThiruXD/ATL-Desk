import { AppShell } from "@/components/dashboard/app-shell"
import { ManufacturingManager } from "@/components/manufacturing/manufacturing-manager"

export default function ManufacturingPage() {
  return (
    <AppShell title="Manufacturing">
      <ManufacturingManager />
    </AppShell>
  )
}
