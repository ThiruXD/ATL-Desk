import Link from "next/link"
import { WifiOffIcon } from "lucide-react"

import { BrandLogo } from "@/components/brand-logo"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export default function OfflinePage() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-muted-foreground">
              <WifiOffIcon />
              <span className="text-xs font-medium uppercase tracking-wider">
                Offline Mode
              </span>
            </div>
            <BrandLogo size={28} />
          </div>
          <CardTitle>You are currently offline</CardTitle>
          <CardDescription>
            ATL Desk could not reach the server. Cached pages remain available,
            and live data will sync once your connection is restored.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Check your mobile data or Wi-Fi connection and try again.
        </CardContent>
        <CardFooter>
          <Button render={<Link href="/" />} nativeButton={false}>
            Return to Dashboard
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
