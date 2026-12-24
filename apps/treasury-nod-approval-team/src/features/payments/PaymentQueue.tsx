import { useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PLANT_LABELS, GROUP_TITLE } from '@/domain/plants'
import type { PaymentEvaluation, PaymentState, PlantId } from '@/domain/types'
import { formatRub } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { resolveAllPaymentWeeks, resolvePaymentWeek } from '@/engine/cashflow'
import type { TreasuryRule } from '@/domain/types'

interface Props {
  payments: PaymentState[]
  evaluations: Record<string, PaymentEvaluation>
  rules: TreasuryRule[]
  plantFilter: PlantId | 'all'
  selectedId: string | null
  onSelect: (id: string) => void
  onFilter: (plant: PlantId | 'all') => void
  onApprove: (id: string) => void
  onHold: (id: string) => void
  onShift: (id: string, week: number) => void
  onExport: () => void
}

function statusBadge(payment: PaymentState, ev: PaymentEvaluation) {
  if (payment.decision === 'approved') return <Badge variant="success">Одобрен</Badge>
  if (payment.decision === 'hold') return <Badge variant="secondary">Отложен</Badge>
  if (payment.decision === 'shifted') return <Badge variant="warning">Перенос</Badge>
  if (ev.compositeFlag === 'blocked') return <Badge variant="destructive">Блок</Badge>
  if (ev.compositeFlag === 'review') return <Badge variant="warning">На проверке</Badge>
  return <Badge variant="default">Ожидает</Badge>
}

export function PaymentQueue({
  payments,
  evaluations,
  rules,
  plantFilter,
  selectedId,
  onSelect,
  onFilter,
  onApprove,
  onHold,
  onShift,
  onExport,
}: Props) {
  const weekById = useMemo(
    () => resolveAllPaymentWeeks(payments, rules),
    [payments, rules],
  )

  const filtered =
    plantFilter === 'all'
      ? payments
      : payments.filter((p) => p.invoice.plantId === plantFilter)

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle>Очередь платежей на согласовании</CardTitle>
          <p className="text-xs text-muted-foreground">{GROUP_TITLE} · Approval Gate активен</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={plantFilter} onValueChange={(v) => onFilter(v as PlantId | 'all')}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Фильтр" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Вся группа</SelectItem>
              <SelectItem value="plant-1">Завод №1</SelectItem>
              <SelectItem value="plant-2">Завод №2</SelectItem>
              <SelectItem value="plant-3">Завод №3</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" type="button" onClick={onExport}>
            CSV одобренных
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-auto p-0">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-muted/80 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Счёт / поставщик</th>
              <th className="px-3 py-2 font-medium">Завод</th>
              <th className="px-3 py-2 font-medium">Сумма</th>
              <th className="px-3 py-2 font-medium">Неделя</th>
              <th className="px-3 py-2 font-medium">Статус</th>
              <th className="px-3 py-2 font-medium">Действия</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => {
              const ev = evaluations[p.invoice.id]
              const week = resolvePaymentWeek(p, weekById) ?? p.invoice.plannedWeek
              return (
                <tr
                  key={p.invoice.id}
                  data-payment-id={p.invoice.id}
                  className={cn(
                    'cursor-pointer border-t border-border hover:bg-muted/40',
                    selectedId === p.invoice.id && 'bg-primary/5',
                  )}
                  onClick={() => onSelect(p.invoice.id)}
                >
                  <td className="px-3 py-2">
                    <p className="font-medium">{p.invoice.invoiceNumber}</p>
                    <p className="text-xs text-muted-foreground">{p.invoice.vendor}</p>
                  </td>
                  <td className="px-3 py-2 text-xs">{PLANT_LABELS[p.invoice.plantId]}</td>
                  <td className="tabular-money px-3 py-2 font-medium">
                    {formatRub(p.invoice.amountRub)}
                  </td>
                  <td className="px-3 py-2 text-xs">Н{week}</td>
                  <td className="px-3 py-2">{statusBadge(p, ev)}</td>
                  <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                    <div className="flex flex-wrap gap-1">
                      <Button
                        size="sm"
                        type="button"
                        data-action="approve"
                        onClick={() => onApprove(p.invoice.id)}
                      >
                        Одобрить
                      </Button>
                      <Button size="sm" variant="outline" type="button" onClick={() => onHold(p.invoice.id)}>
                        Отложить
                      </Button>
                      <Select
                        onValueChange={(w) => onShift(p.invoice.id, Number(w))}
                      >
                        <SelectTrigger className="h-8 w-[88px]">
                          <SelectValue placeholder="Неделя" />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 13 }, (_, i) => i + 1).map((w) => (
                            <SelectItem key={w} value={String(w)}>
                              Н{w}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}