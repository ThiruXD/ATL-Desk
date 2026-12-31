import { AppShell } from "@/components/dashboard/app-shell"
import { ProfilesManager } from "@/components/profiles/profiles-manager"

export default function ProfilesPage() {
  return (
    <AppShell title="Profiles & Access">
      <ProfilesManager />
    </AppShell>
  )
}
