"use client"

import { Badge } from "@/components/ui/badge"
import { DataTable } from "@/components/ui/data-table"

export interface OverviewModuleRow {
  module: string
  technology: string
  location: string
  status: string
}

export function OverviewTable({
  modules,
}: {
  modules: readonly OverviewModuleRow[]
}) {
  return (
    <DataTable
      data={modules}
      getRowId={(m) => m.module}
      searchPlaceholder="Search modules..."
      columns={[
        {
          id: "module",
          header: "Module",
          sortValue: (m) => m.module,
          filterValue: (m) => m.module,
          className: "font-medium",
          cell: (m) => m.module,
        },
        {
          id: "technology",
          header: "Implementation",
          sortValue: (m) => m.technology,
          filterValue: (m) => m.technology,
          cell: (m) => m.technology,
        },
        {
          id: "location",
          header: "Files",
          filterValue: (m) => m.location,
          className: "font-mono text-xs text-muted-foreground",
          cell: (m) => m.location,
        },
        {
          id: "status",
          header: "Status",
          sortValue: (m) => m.status,
          headerClassName: "text-right",
          className: "text-right",
          cell: (m) => <Badge variant="success">{m.status}</Badge>,
        },
      ]}
      getViewDetails={(m) => ({
        title: m.module,
        fields: [
          { label: "Module", value: m.module },
          { label: "Implementation", value: m.technology },
          { label: "Files", value: m.location },
          { label: "Status", value: m.status },
        ],
      })}
    />
  )
}
