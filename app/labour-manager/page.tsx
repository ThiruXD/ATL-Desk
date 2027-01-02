import { AppShell } from "@/components/dashboard/app-shell"
import { LabourManagerPortal } from "@/components/labour/labour-manager-portal"

export default function LabourManagerPage() {
  return (
    <AppShell title="Labour Manager Portal">
      <LabourManagerPortal />
    </AppShell>
  )
}
