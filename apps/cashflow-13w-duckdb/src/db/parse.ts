import type {
  FlowDirection,
  ForecastResult,
  ForecastSummary,
  OperationCategory,
  ScenarioParams,
  WeekForecast,
  WeekOperation,
} from '../domain/types'

export type SqlRow = Record<string, unknown>

export function asInt(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value)
  if (typeof value === 'bigint') return Number(value)
  if (typeof value === 'string' && value.trim() !== '') return Math.round(Number(value))
  if (value instanceof Uint32Array) {
    return value[0] + value[1] * 2 ** 32
  }
  if (value == null) return 0
  throw new Error(`Не удалось прочитать целое число из значения ${String(value)}`)
}

export function asIntOrNull(value: unknown): number | null {
  if (value == null) return null
  return asInt(value)
}

export function asText(value: unknown): string {
  if (typeof value === 'string') return value.slice(0, 10) === value || value.includes('-')
    ? value.slice(0, 10)
    : value
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value === 'number') return new Date(value).toISOString().slice(0, 10)
  throw new Error(`Не удалось прочитать текст из значения ${String(value)}`)
}

export function asPlainText(value: unknown): string {
  if (typeof value === 'string') return value
  throw new Error(`Не удалось прочитать строку из значения ${String(value)}`)
}

function asDirection(value: unknown): FlowDirection {
  if (value === 'in' || value === 'out') return value
  throw new Error(`Неизвестное направление потока: ${String(value)}`)
}

function asCategory(value: unknown): OperationCategory {
  switch (value) {
    case 'customer':
    case 'supplier':
    case 'payroll':
    case 'tax':
    case 'rent_energy':
    case 'loan':
    case 'equipment':
      return value
    default: {
      const exhaustive: never = value as never
      throw new Error(`Неизвестная статья: ${String(exhaustive)}`)
    }
  }
}

export function parseWeeks(rows: SqlRow[]): WeekForecast[] {
  return rows.map((row) => ({
    weekNo: asInt(row.week_no),
    startDate: asText(row.start_date),
    endDate: asText(row.end_date),
    openingRub: asInt(row.opening),
    inflowsRub: asInt(row.inflows),
    outflowsRub: asInt(row.outflows),
    closingRub: asInt(row.closing),
  }))
}

export function parseSummary(row: SqlRow): ForecastSummary {
  return {
    lowestClosingRub: asInt(row.lowest_closing),
    lowestWeekNo: asInt(row.lowest_week),
    firstBreachWeekNo: asIntOrNull(row.first_breach_week),
    firstBreachShortfallRub: asInt(row.first_breach_shortfall),
    shortfallRub: asInt(row.shortfall),
    beyondHorizonRub: asInt(row.beyond_horizon),
    endingRub: asInt(row.ending),
  }
}

export function parseWeekOperations(rows: SqlRow[]): WeekOperation[] {
  return rows.map((row) => ({
    id: asInt(row.id),
    date: asText(row.op_date),
    effectiveDate: asText(row.effective_date),
    amountRub: asInt(row.amount),
    direction: asDirection(row.direction),
    category: asCategory(row.category),
    counterparty: asPlainText(row.counterparty),
    title: asPlainText(row.title),
  }))
}

export function assembleForecast(
  params: ScenarioParams,
  weekRows: SqlRow[],
  summaryRow: SqlRow,
): ForecastResult {
  return {
    params,
    weeks: parseWeeks(weekRows),
    summary: parseSummary(summaryRow),
  }
}
