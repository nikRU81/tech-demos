import { useMemo, useState } from "react"
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import { STAGE_LABEL, type Opportunity, type Stage } from "@/engine/types"
import { formatMln } from "@/lib/format"

type DealRow = {
  id: string
  name: string
  seller: string
  stage: Stage
  amountRub: number
  discountPct: number
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
})
const helper = createColumnHelper<typeof features, DealRow>()

export function DealsTable({
  rows,
  onSelect,
}: {
  rows: DealRow[]
  onSelect?: (id: string) => void
}) {
  const [sorting, setSorting] = useState([{ id: "amountRub", desc: true }])
  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor("id", { header: "Сделка" }),
        helper.accessor("name", { header: "Предмет" }),
        helper.accessor("seller", { header: "Продавец" }),
        helper.accessor("stage", {
          header: "Стадия",
          cell: (info) => STAGE_LABEL[info.getValue()],
        }),
        helper.accessor("amountRub", {
          header: "Сумма",
          cell: (info) => formatMln(info.getValue()),
        }),
        helper.accessor("discountPct", {
          header: "Скидка",
          cell: (info) => `${info.getValue().toFixed(1)}%`,
        }),
      ]),
    [],
  )
  const table = useTable({
    features,
    columns,
    data: rows,
    state: { sorting },
    onSortingChange: setSorting,
  })

  return (
    <div className="overflow-auto rounded-lg ring-1 ring-foreground/10">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/60 text-xs text-muted-foreground">
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th key={header.id} className="px-3 py-2 font-medium">
                  {header.isPlaceholder ? null : (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1"
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <table.FlexRender header={header} />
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
              className="cursor-pointer border-t hover:bg-muted/40"
              onClick={() => onSelect?.(row.original.id)}
            >
              {row.getAllCells().map((cell) => (
                <td key={cell.id} className="px-3 py-2">
                  <table.FlexRender cell={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function toDealRows(
  opportunities: Opportunity[],
  sellerName: (id: string) => string,
): DealRow[] {
  return opportunities.map((opp) => ({
    id: opp.id,
    name: opp.name,
    seller: sellerName(opp.sellerId),
    stage: opp.stage,
    amountRub: opp.amountRub,
    discountPct: opp.discountPct,
  }))
}
