import type { ForecastResult, ScenarioParams, WeekOperation } from '../domain/types'
import {
  asInt,
  asText,
  assembleForecast,
  parseWeekOperations,
  type SqlRow,
} from './parse'
import {
  customerConservationSql,
  equipmentMoveSql,
  forecastSql,
  seedSql,
  SETUP_SQL,
  SETTINGS_SQL,
  summarySql,
  weekOperationsSql,
} from './sql'

export type SqlClient = {
  exec: (sql: string) => Promise<void>
  query: (sql: string) => Promise<SqlRow[]>
}

export function serializeClient(client: SqlClient): SqlClient {
  let tail: Promise<void> = Promise.resolve()
  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const run = tail.then(work, work)
    const settled = run.then(
      () => undefined,
      () => undefined,
    )
    tail = settled
    return run
  }
  return {
    exec: (sql) => enqueue(() => client.exec(sql)),
    query: (sql) => enqueue(() => client.query(sql)),
  }
}

export async function prepareDatabase(client: SqlClient): Promise<void> {
  for (const statement of SETUP_SQL.split(';').map((part) => part.trim()).filter(Boolean)) {
    await client.exec(statement)
  }
  for (const statement of seedSql().split(';').map((part) => part.trim()).filter(Boolean)) {
    await client.exec(statement)
  }
}

export async function runForecast(
  client: SqlClient,
  params: ScenarioParams,
): Promise<ForecastResult> {
  const weeks = await client.query(forecastSql(params))
  const summaryRows = await client.query(summarySql(params))
  const summary = summaryRows[0]
  if (!summary) {
    throw new Error('DuckDB не вернул сводку прогноза')
  }
  return assembleForecast(params, weeks, summary)
}

export async function runWeekOperations(
  client: SqlClient,
  params: ScenarioParams,
  weekNo: number,
): Promise<WeekOperation[]> {
  const rows = await client.query(weekOperationsSql(params, weekNo))
  return parseWeekOperations(rows)
}

export async function runCustomerConservation(
  client: SqlClient,
  params: ScenarioParams,
): Promise<{ inHorizon: number; beyondHorizon: number; originalTotal: number }> {
  const rows = await client.query(customerConservationSql(params))
  const row = rows[0]
  if (!row) throw new Error('DuckDB не вернул сверку поступлений')
  return {
    inHorizon: asInt(row.in_horizon),
    beyondHorizon: asInt(row.beyond_horizon),
    originalTotal: asInt(row.original_total),
  }
}

export async function runEquipmentMove(
  client: SqlClient,
  params: ScenarioParams,
): Promise<{ originalAmount: number; effectiveAmount: number; originalDate: string; effectiveDate: string }> {
  const rows = await client.query(equipmentMoveSql(params))
  const row = rows[0]
  if (!row) throw new Error('DuckDB не вернул платёж за оборудование')
  return {
    originalAmount: asInt(row.original_amount),
    effectiveAmount: asInt(row.effective_amount),
    originalDate: asText(row.original_date),
    effectiveDate: asText(row.effective_date),
  }
}

export async function readSettings(
  client: SqlClient,
): Promise<{ openingBalanceRub: number; minBalanceRub: number }> {
  const rows = await client.query(SETTINGS_SQL)
  const row = rows[0]
  if (!row) throw new Error('DuckDB не вернул настройки предприятия')
  return {
    openingBalanceRub: asInt(row.opening_balance),
    minBalanceRub: asInt(row.min_balance),
  }
}
