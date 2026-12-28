import { formatIsoRu } from '../domain/calendar'
import type { ForecastResult } from '../domain/types'

function csvCell(value: string | number): string {
  const text = String(value)
  if (/[;"\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`
  }
  return text
}

export function forecastToCsv(forecast: ForecastResult): string {
  const header = [
    'Неделя',
    'Начало',
    'Конец',
    'Остаток на начало, руб',
    'Поступления, руб',
    'Платежи, руб',
    'Остаток на конец, руб',
  ]
  const lines = [
    header.join(';'),
    ...forecast.weeks.map((week) =>
      [
        week.weekNo,
        formatIsoRu(week.startDate),
        formatIsoRu(week.endDate),
        week.openingRub,
        week.inflowsRub,
        week.outflowsRub,
        week.closingRub,
      ]
        .map(csvCell)
        .join(';'),
    ),
  ]
  return `\uFEFF${lines.join('\r\n')}\r\n`
}
