import { AppShell } from "@/components/dashboard/app-shell"
import { LabourManagerAccounts } from "@/components/labour/labour-manager-accounts"

export default function LabourManagerAccountsPage() {
  return (
    <AppShell title="My Accounts">
      <LabourManagerAccounts />
    </AppShell>
  )
}
