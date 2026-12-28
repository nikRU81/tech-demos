import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import type { CloseKpis } from '@/db/types'
import { formatMoney } from '@/lib/utils'
import { CheckCircle2, AlertTriangle } from 'lucide-react'

export function KpiBar({ kpis }: { kpis: CloseKpis }) {
  return (
    <Card className="border-primary/15">
      <CardContent className="grid gap-3 pt-4 md:grid-cols-6">
        <Kpi label="Всего проводок" value={String(kpis.total_entries)} />
        <Kpi label="Осталось ошибок" value={String(kpis.defects_total)} highlight={kpis.defects_total > 0} />
        <Kpi label="Дубли" value={String(kpis.defects_duplicate)} />
        <Kpi label="Дт ≠ Кт" value={String(kpis.defects_imbalance)} />
        <Kpi label="Пустая аналитика" value={String(kpis.defects_empty_analytics)} />
        <Kpi label="Ошибки периода" value={String(kpis.defects_period)} />
        <Kpi
          label="Δ Дт − Кт"
          value={formatMoney(kpis.debit_credit_delta)}
          className="tabular-money md:col-span-2"
        />
        <div className="flex items-center gap-2 md:col-span-4">
          {kpis.export_ready ? (
            <Badge variant="success" className="gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Готово к выгрузке
            </Badge>
          ) : (
            <Badge variant="warning" className="gap-1">
              <AlertTriangle className="h-3.5 w-3.5" />
              Требуется очистка перед выгрузкой
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function Kpi({
  label,
  value,
  highlight,
  className,
}: {
  label: string
  value: string
  highlight?: boolean
  className?: string
}) {
  return (
    <div className={className}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-semibold tabular-money ${highlight ? 'text-destructive' : ''}`}>
        {value}
      </p>
    </div>
  )
}