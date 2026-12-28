import { formatWeekRange } from '@/domain/calendar'
import type { WeekForecast } from '@/domain/types'
import { formatMln } from '@/lib/format'

type Props = {
  weeks: WeekForecast[]
  minBalanceRub: number
  onSelectWeek: (weekNo: number) => void
}

export function WeekTable({ weeks, minBalanceRub, onSelectWeek }: Props) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-panel" data-testid="week-table">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
          <tr>
            <th className="px-3 py-2 font-medium whitespace-nowrap">Неделя</th>
            <th className="px-3 py-2 font-medium whitespace-nowrap">Период</th>
            <th className="hidden px-3 py-2 text-right font-medium whitespace-nowrap md:table-cell">Начало</th>
            <th className="hidden px-3 py-2 text-right font-medium whitespace-nowrap sm:table-cell">Приход</th>
            <th className="hidden px-3 py-2 text-right font-medium whitespace-nowrap sm:table-cell">Расход</th>
            <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Конец</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => {
            const below = week.closingRub < minBalanceRub
            return (
              <tr
                key={week.weekNo}
                className="cursor-pointer border-b border-line/70 hover:bg-panel-2"
                data-testid={`week-row-${week.weekNo}`}
                onClick={() => onSelectWeek(week.weekNo)}
              >
                <td className="px-3 py-2 whitespace-nowrap">{week.weekNo}</td>
                <td className="px-3 py-2 text-muted whitespace-nowrap">{formatWeekRange(week.startDate, week.endDate)}</td>
                <td className="tabular-money hidden px-3 py-2 text-right whitespace-nowrap md:table-cell">{formatMln(week.openingRub)}</td>
                <td className="tabular-money hidden px-3 py-2 text-right whitespace-nowrap text-good sm:table-cell">{formatMln(week.inflowsRub)}</td>
                <td className="tabular-money hidden px-3 py-2 text-right whitespace-nowrap sm:table-cell">{formatMln(week.outflowsRub)}</td>
                <td
                  className={`tabular-money px-3 py-2 text-right whitespace-nowrap ${below ? 'text-bad' : 'text-sand'}`}
                >
                  {formatMln(week.closingRub)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="px-3 py-2 text-xs text-muted">Суммы в млн ₽. Нажмите неделю, чтобы открыть операции.</p>
    </div>
  )
}
