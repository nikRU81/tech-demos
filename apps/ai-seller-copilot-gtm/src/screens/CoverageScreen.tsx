import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import {
  baselineHours,
  recommendedHours,
  simulateWhatIf,
  tierCounts,
  type CoverageRow,
  type WhatIfInput,
} from '@/engine/coverage'
import { formatHours, formatPct, formatRoi, formatRub } from '@/engine/format'
import { channelLabel, industryLabel, tierLabel } from '@/engine/labels'
import type { CoverageTier } from '@/engine/schema'

export function CoverageScreen({
  rows,
  whatIf,
  onWhatIf,
  onRunAgent,
  onOpenAccount,
}: {
  rows: CoverageRow[]
  whatIf: WhatIfInput
  onWhatIf: (next: WhatIfInput) => void
  onRunAgent: () => void
  onOpenAccount: (accountId: string) => void
}) {
  const [query, setQuery] = useState('')
  const [tier, setTier] = useState<CoverageTier | 'all'>('all')
  const counts = tierCounts(rows)
  const roi = simulateWhatIf(rows, whatIf)
  const baseline = baselineHours(rows)
  const recommended = recommendedHours(rows)

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      const matchesTier = tier === 'all' || row.tier === tier
      const hay = `${row.account.name} ${row.account.region} ${industryLabel(row.account.industry)}`.toLowerCase()
      return matchesTier && hay.includes(query.toLowerCase())
    })
  }, [query, rows, tier])

  const columns = useMemo<ColumnDef<CoverageRow>[]>(
    () => [
      {
        accessorFn: (row) => row.account.name,
        id: 'name',
        header: 'Клиент',
        cell: ({ row }) => (
          <button className="text-left font-medium hover:underline" onClick={() => onOpenAccount(row.original.accountId)}>
            {row.original.account.name}
          </button>
        ),
      },
      {
        accessorFn: (row) => industryLabel(row.account.industry),
        id: 'industry',
        header: 'Отрасль',
      },
      {
        accessorKey: 'tier',
        header: 'Ярус',
        cell: ({ row }) => <Badge variant="secondary">{tierLabel(row.original.tier)}</Badge>,
      },
      {
        accessorKey: 'score',
        header: 'Балл',
        cell: ({ row }) => <span className="tabular">{row.original.score.toFixed(3)}</span>,
      },
      {
        accessorFn: (row) => row.account.annualPotentialRub,
        id: 'potential',
        header: 'Потенциал',
        cell: ({ row }) => <span className="tabular">{formatRub(row.original.account.annualPotentialRub)}</span>,
      },
      {
        accessorFn: (row) => row.account.marginPct,
        id: 'margin',
        header: 'Маржа',
        cell: ({ row }) => formatPct(row.original.account.marginPct),
      },
      {
        accessorKey: 'recommendedChannel',
        header: 'Канал',
        cell: ({ row }) => channelLabel(row.original.recommendedChannel),
      },
      {
        accessorKey: 'cadence',
        header: 'Каденс',
      },
    ],
    [onOpenAccount],
  )

  const table = useReactTable({
    data: filtered,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 8 } },
  })

  const chartData = [
    {
      name: 'Выручка',
      сейчас: Number((roi.before.expectedRevenueRub / 1_000_000).toFixed(1)),
      сценарий: Number((roi.after.expectedRevenueRub / 1_000_000).toFixed(1)),
    },
    {
      name: 'Вклад',
      сейчас: Number((roi.before.contributionRub / 1_000_000).toFixed(1)),
      сценарий: Number((roi.after.contributionRub / 1_000_000).toFixed(1)),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-4">
        <Kpi title="Стратегические" value={String(counts.strategic)} hint="полевой контур" />
        <Kpi title="Рост" value={String(counts.growth)} hint="внутренние продажи" />
        <Kpi title="Транзакционные" value={String(counts.transactional)} hint="цифровой менеджер" />
        <Kpi title="ROI сценария" value={formatRoi(roi.after.salesRoi)} hint={`сейчас ${formatRoi(roi.before.salesRoi)}`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>What-if: часы продавцов</CardTitle>
            <Button onClick={onRunAgent}>Запустить агента покрытия</Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <HourSlider
              label="Стратегический ярус"
              value={whatIf.hoursByTier.strategic}
              baseline={baseline.strategic}
              recommended={recommended.strategic}
              max={Math.max(800, recommended.strategic + 80)}
              onChange={(strategic) => onWhatIf({ ...whatIf, hoursByTier: { ...whatIf.hoursByTier, strategic } })}
            />
            <HourSlider
              label="Ярус роста"
              value={whatIf.hoursByTier.growth}
              baseline={baseline.growth}
              recommended={recommended.growth}
              max={Math.max(900, recommended.growth + 80)}
              onChange={(growth) => onWhatIf({ ...whatIf, hoursByTier: { ...whatIf.hoursByTier, growth } })}
            />
            <HourSlider
              label="Транзакционный ярус"
              value={whatIf.hoursByTier.transactional}
              baseline={baseline.transactional}
              recommended={recommended.transactional}
              max={Math.max(400, recommended.transactional + 40)}
              onChange={(transactional) =>
                onWhatIf({ ...whatIf, hoursByTier: { ...whatIf.hoursByTier, transactional } })
              }
            />
            <HourSlider
              label="Места цифрового менеджера"
              value={whatIf.digitalSeats}
              baseline={2}
              recommended={6}
              max={12}
              step={1}
              unit="мест"
              onChange={(digitalSeats) => onWhatIf({ ...whatIf, digitalSeats })}
            />
            <div className="grid gap-2 text-sm md:grid-cols-2">
              <p>Ожидаемая выручка: {formatRub(roi.after.expectedRevenueRub)}</p>
              <p>Стоимость обслуживания: {formatRub(roi.after.costToServeRub)}</p>
              <p>Сдвиг выручки: {formatRub(roi.deltaRevenueRub)}</p>
              <p>Сдвиг стоимости: {formatRub(roi.deltaCostRub)}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Выручка и вклад до и после, млн ₽</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="сейчас" fill="#8aa0b8" />
                <Bar dataKey="сценарий" fill="#1e3a5f" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="gap-3">
          <CardTitle>Матрица покрытия</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Поиск по клиенту, региону, отрасли"
              className="max-w-sm"
            />
            {(['all', 'strategic', 'growth', 'transactional'] as const).map((item) => (
              <Button
                key={item}
                size="sm"
                variant={tier === item ? 'default' : 'outline'}
                onClick={() => setTier(item)}
              >
                {item === 'all' ? 'Все ярусы' : tierLabel(item)}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                {table.getHeaderGroups().map((group) => (
                  <tr key={group.id} className="border-b">
                    {group.headers.map((header) => (
                      <th key={header.id} className="px-2 py-2 font-medium">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="border-b border-border/70">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-2 py-2">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span>
              {filtered.length} клиентов · стр. {table.getState().pagination.pageIndex + 1}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
                Назад
              </Button>
              <Button size="sm" variant="outline" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
                Дальше
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function Kpi({ title, value, hint }: { title: string; value: string; hint: string }) {
  return (
    <Card size="sm">
      <CardContent>
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className="tabular text-2xl font-semibold">{value}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  )
}

function HourSlider({
  label,
  value,
  baseline,
  recommended,
  max,
  step = 1,
  unit = 'ч',
  onChange,
}: {
  label: string
  value: number
  baseline: number
  recommended: number
  max: number
  step?: number
  unit?: string
  onChange: (value: number) => void
}) {
  const formatValue = (amount: number) => (unit === 'ч' ? formatHours(amount) : `${amount} ${unit}`)
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <Label>{label}</Label>
        <span className="tabular text-right text-muted-foreground">
          {formatValue(value)} · сейчас {formatValue(baseline)} · норма {formatValue(recommended)}
        </span>
      </div>
      <Slider
        min={0}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(next) => {
          const resolved = Array.isArray(next) ? next[0] : next
          if (typeof resolved === 'number') onChange(resolved)
        }}
      />
    </div>
  )
}
