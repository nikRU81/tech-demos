import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { BASELINE_PARAMS } from '../domain/types'
import { PRESETS } from '../domain/presets'
import { COMPANY } from '../domain/seed'
import { openNodeDatabase } from './engine-node'
import {
  readSettings,
  runCustomerConservation,
  runEquipmentMove,
  runForecast,
  type SqlClient,
} from './query'

let client: SqlClient & { close: () => void }

beforeAll(async () => {
  client = await openNodeDatabase()
})

afterAll(() => {
  client.close()
})

describe('недельный остаток', () => {
  test('конец недели равен началу плюс поступления минус платежи', async () => {
    const forecast = await runForecast(client, BASELINE_PARAMS)
    expect(forecast.weeks).toHaveLength(13)
    for (const week of forecast.weeks) {
      expect(week.closingRub).toBe(week.openingRub + week.inflowsRub - week.outflowsRub)
    }
  })

  test('начало каждой недели равно концу предыдущей', async () => {
    const forecast = await runForecast(client, BASELINE_PARAMS)
    const settings = await readSettings(client)
    expect(forecast.weeks[0]?.openingRub).toBe(settings.openingBalanceRub)
    for (let index = 1; index < forecast.weeks.length; index += 1) {
      expect(forecast.weeks[index]?.openingRub).toBe(forecast.weeks[index - 1]?.closingRub)
    }
  })
})

describe('сценарии', () => {
  test('нулевые ползунки в точности повторяют базовый сценарий', async () => {
    const baseline = await runForecast(client, BASELINE_PARAMS)
    const zeros = await runForecast(client, {
      delayDays: 0,
      purchaseDeltaPct: 0,
      equipmentShiftWeeks: 0,
    })
    expect(zeros.weeks).toEqual(baseline.weeks)
    expect(zeros.summary).toEqual(baseline.summary)
  })

  test('задержка сохраняет сумму поступлений вместе с хвостом за горизонтом', async () => {
    const delayed = await runCustomerConservation(client, {
      delayDays: 28,
      purchaseDeltaPct: 0,
      equipmentShiftWeeks: 0,
    })
    expect(delayed.inHorizon + delayed.beyondHorizon).toBe(delayed.originalTotal)
    expect(delayed.beyondHorizon).toBeGreaterThan(0)

    const forecast = await runForecast(client, {
      delayDays: 28,
      purchaseDeltaPct: 0,
      equipmentShiftWeeks: 0,
    })
    expect(forecast.summary.beyondHorizonRub).toBe(delayed.beyondHorizon)
  })

  test('перенос крупного платежа не меняет его сумму', async () => {
    const moved = await runEquipmentMove(client, {
      delayDays: 0,
      purchaseDeltaPct: 0,
      equipmentShiftWeeks: 3,
    })
    expect(moved.effectiveAmount).toBe(moved.originalAmount)
    expect(moved.effectiveDate).not.toBe(moved.originalDate)
  })

  test('базовый сценарий выше минимума, стресс уходит ниже', async () => {
    const settings = await readSettings(client)
    const baseline = await runForecast(client, BASELINE_PARAMS)
    expect(baseline.summary.lowestClosingRub).toBeGreaterThanOrEqual(settings.minBalanceRub)
    expect(baseline.summary.firstBreachWeekNo).toBeNull()

    const stressed = []
    for (const preset of PRESETS) {
      if (preset.id === 'baseline') continue
      stressed.push(await runForecast(client, preset.params))
    }
    expect(stressed.some((item) => item.summary.lowestClosingRub < settings.minBalanceRub)).toBe(
      true,
    )
    expect(COMPANY.minBalanceRub).toBe(settings.minBalanceRub)
  })

  test('нехватка первой недели ниже минимума считается по этой неделе', async () => {
    const settings = await readSettings(client)
    const forecast = await runForecast(client, {
      delayDays: 28,
      purchaseDeltaPct: 25,
      equipmentShiftWeeks: 3,
    })
    const firstWeek = forecast.weeks.find(
      (week) => week.weekNo === forecast.summary.firstBreachWeekNo,
    )
    expect(firstWeek).toBeDefined()
    expect(forecast.summary.firstBreachShortfallRub).toBe(
      settings.minBalanceRub - (firstWeek?.closingRub ?? 0),
    )
    expect(forecast.summary.shortfallRub).toBe(
      settings.minBalanceRub - forecast.summary.lowestClosingRub,
    )
    expect(forecast.summary.firstBreachShortfallRub).toBeLessThan(forecast.summary.shortfallRub)
  })
})
