import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatIsoRu, formatWeekRange } from '@/domain/calendar'
import { CATEGORY_LABEL, type WeekForecast, type WeekOperation } from '@/domain/types'
import { formatMln, formatRub } from '@/lib/format'

type Props = {
  week: WeekForecast | null
  operations: WeekOperation[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function WeekSheet({ week, operations, open, onOpenChange }: Props) {
  const grouped = new Map<string, WeekOperation[]>()
  for (const item of operations) {
    const key = CATEGORY_LABEL[item.category]
    const list = grouped.get(key) ?? []
    list.push(item)
    grouped.set(key, list)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent data-testid="week-sheet">
        <SheetHeader>
          <SheetTitle>
            {week
              ? `Неделя ${week.weekNo} · ${formatWeekRange(week.startDate, week.endDate)}`
              : 'Неделя'}
          </SheetTitle>
          {week ? (
            <p className="text-sm text-muted">
              Остаток на конец {formatMln(week.closingRub)} млн ₽
            </p>
          ) : null}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {operations.length === 0 ? (
            <p className="text-sm text-muted">На этой неделе операций нет.</p>
          ) : (
            [...grouped.entries()].map(([label, items]) => (
              <section key={label} className="mb-4">
                <h3 className="mb-2 text-xs tracking-wide text-copper uppercase">{label}</h3>
                <ul className="space-y-2">
                  {items.map((item) => (
                    <li key={item.id} className="rounded-md border border-line bg-panel-2 px-3 py-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm">{item.title}</p>
                          <p className="text-xs text-muted">
                            {item.counterparty} · {formatIsoRu(item.effectiveDate)}
                          </p>
                        </div>
                        <p
                          className={`tabular-money text-sm ${item.direction === 'in' ? 'text-good' : 'text-sand'}`}
                        >
                          {item.direction === 'in' ? '+' : '−'}
                          {formatRub(item.amountRub)} ₽
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
