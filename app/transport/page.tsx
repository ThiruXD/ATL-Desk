import { AppShell } from "@/components/dashboard/app-shell"
import { TransportManager } from "@/components/transport/transport-manager"

export default function TransportPage() {
  return (
    <AppShell title="Transport">
      <TransportManager />
    </AppShell>
  )
}
