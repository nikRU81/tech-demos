import { useMemo, useState } from "react"
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import type { Account } from "@/engine/schemas"
import type { HealthBand } from "@/engine/account360"
import { formatRub, healthLabel, industryLabel } from "@/lib/format"

export type AccountRow = {
  account: Account
  healthScore: number
  healthBand: HealthBand
  revenue24mRub: number
  churnFlag: boolean
}

export function AccountTable({
  rows,
  selectedId,
  onSelect,
}: {
  rows: AccountRow[]
  selectedId: string
  onSelect: (id: string) => void
}) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "healthScore", desc: false }])
  const [filter, setFilter] = useState("")
  const columns = useMemo<ColumnDef<AccountRow>[]>(
    () => [
      {
        id: "name",
        accessorFn: (row) => row.account.name,
        header: "Клиент",
        cell: ({ row }) => (
          <button className="text-left font-medium hover:underline" onClick={() => onSelect(row.original.account.id)}>
            {row.original.account.name}
          </button>
        ),
      },
      {
        id: "industry",
        accessorFn: (row) => industryLabel(row.account.industry),
        header: "Отрасль",
      },
      {
        id: "region",
        accessorFn: (row) => row.account.region,
        header: "Регион",
      },
      {
        id: "healthScore",
        accessorFn: (row) => row.healthScore,
        header: "Здоровье",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="tabular-nums">{row.original.healthScore}</span>
            <Badge variant={row.original.healthBand === "risk" ? "destructive" : "secondary"}>
              {healthLabel(row.original.healthBand)}
            </Badge>
          </div>
        ),
      },
      {
        id: "revenue",
        accessorFn: (row) => row.revenue24mRub,
        header: "Выручка 24 мес.",
        cell: ({ row }) => <span className="tabular-nums">{formatRub(row.original.revenue24mRub)}</span>,
      },
      {
        id: "churn",
        accessorFn: (row) => (row.churnFlag ? "возврат" : "норма"),
        header: "Отток",
        cell: ({ row }) => (row.original.churnFlag ? <Badge variant="destructive">возврат объёма</Badge> : "нет флага"),
      },
    ],
    [onSelect],
  )

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter: filter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  return (
    <div className="space-y-3">
      <Input
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
        placeholder="Найти клиента, отрасль или регион"
        aria-label="Поиск клиента"
      />
      <div className="overflow-auto rounded-xl ring-1 ring-foreground/10">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th key={header.id} className="px-3 py-2 font-medium">
                    {header.isPlaceholder ? null : (
                      <button className="hover:underline" onClick={header.column.getToggleSortingHandler()}>
                        {flexRender(header.column.columnDef.header, header.getContext())}
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className={row.original.account.id === selectedId ? "bg-sky-50" : "hover:bg-muted/40"}
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="border-t px-3 py-2">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
