import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card"
import { SidebarMenu, SidebarMenuItem, SidebarMenuSkeleton } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

/**
 * Skeleton placeholder matching `Button` dimensions.
 */
export function ButtonSkeleton({
  size = "default",
  className,
}: {
  size?: "sm" | "default" | "lg" | "icon"
  className?: string
}) {
  return (
    <Skeleton
      className={cn(
        "rounded-md",
        size === "sm" && "h-6 w-16",
        size === "default" && "h-7 w-24",
        size === "lg" && "h-8 w-28",
        size === "icon" && "size-7",
        className
      )}
    />
  )
}

/**
 * Skeleton placeholder matching `Badge` pill dimensions.
 */
export function BadgeSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-5 w-16 rounded-full", className)} />
}

/**
 * Skeleton placeholder matching `Avatar` sizes.
 */
export function AvatarSkeleton({
  size = "default",
  className,
}: {
  size?: "sm" | "default" | "lg"
  className?: string
}) {
  return (
    <Skeleton
      className={cn(
        "shrink-0 rounded-full",
        size === "sm" && "size-6",
        size === "default" && "size-8",
        size === "lg" && "size-10",
        className
      )}
    />
  )
}

/**
 * Skeleton placeholder matching `Input` height and radius.
 */
export function InputSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-7 w-full rounded-md", className)} />
}

/**
 * Skeleton placeholder matching `Card` composition (`CardHeader`, `CardContent`, optional `CardFooter`).
 */
export function CardSkeleton({
  showFooter = false,
  lines = 2,
  className,
}: {
  showFooter?: boolean
  lines?: number
  className?: string
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="size-4 rounded-sm" />
        </div>
        <Skeleton className="h-5 w-32" />
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {Array.from({ length: lines }).map((_, idx) => (
          <Skeleton
            key={idx}
            className={cn("h-3", idx === lines - 1 ? "w-3/4" : "w-full")}
          />
        ))}
      </CardContent>
      {showFooter && (
        <CardFooter>
          <ButtonSkeleton />
        </CardFooter>
      )}
    </Card>
  )
}

/**
 * Skeleton placeholder matching `Table` rows and columns.
 */
export function TableSkeleton({
  columns = 4,
  rows = 5,
  className,
}: {
  columns?: number
  rows?: number
  className?: string
}) {
  return (
    <Table className={className}>
      <TableHeader>
        <TableRow>
          {Array.from({ length: columns }).map((_, colIdx) => (
            <TableHead key={colIdx}>
              <Skeleton className="h-3.5 w-20" />
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <TableRow key={rowIdx}>
            {Array.from({ length: columns }).map((_, colIdx) => (
              <TableCell key={colIdx}>
                {colIdx === columns - 1 ? (
                  <div className="flex justify-end">
                    <BadgeSkeleton />
                  </div>
                ) : (
                  <Skeleton
                    className={cn(
                      "h-3.5",
                      colIdx === 0 ? "w-28" : "w-40"
                    )}
                  />
                )}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/**
 * Skeleton placeholder for sidebar navigation items.
 */
export function SidebarNavSkeleton({ items = 5 }: { items?: number }) {
  return (
    <SidebarMenu>
      {Array.from({ length: items }).map((_, idx) => (
        <SidebarMenuItem key={idx}>
          <SidebarMenuSkeleton showIcon />
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  )
}

/**
 * Skeleton placeholder for the mobile bottom navigation bar.
 */
export function MobileNavSkeleton({ items = 4 }: { items?: number }) {
  return (
    <ul className="grid h-14 auto-cols-fr grid-flow-col items-center">
      {Array.from({ length: items }).map((_, idx) => (
        <li
          key={idx}
          className="flex h-full flex-col items-center justify-center gap-1.5"
        >
          <Skeleton className="size-4 rounded-sm" />
          <Skeleton className="h-2.5 w-10" />
        </li>
      ))}
    </ul>
  )
}

/**
 * Full dashboard overview skeleton composing KPI `CardSkeleton`s and a `TableSkeleton`.
 */
export function DashboardOverviewSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <CardSkeleton key={idx} lines={2} />
        ))}
      </div>

      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-3.5 w-72" />
        </CardHeader>
        <CardContent>
          <TableSkeleton columns={4} rows={6} />
        </CardContent>
      </Card>
    </div>
  )
}
