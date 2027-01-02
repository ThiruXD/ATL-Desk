import { AppShell } from "@/components/dashboard/app-shell"
import { LabourManagerPortal } from "@/components/labour/labour-manager-portal"

export default function LabourManagerAssignedLaboursPage() {
  return (
    <AppShell title="Assigned Labours">
      <LabourManagerPortal />
    </AppShell>
  )
}
