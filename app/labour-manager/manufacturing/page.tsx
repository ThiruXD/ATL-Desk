import { AppShell } from "@/components/dashboard/app-shell"
import { ManufacturingManager } from "@/components/manufacturing/manufacturing-manager"

export default function LabourManagerManufacturingPage() {
  return (
    <AppShell title="Manufacturing">
      <ManufacturingManager readOnly />
    </AppShell>
  )
}
