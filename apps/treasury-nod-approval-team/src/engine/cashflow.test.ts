import { describe, expect, test } from 'bun:test'
import { defaultPayments, defaultRules } from '../domain/seed'
import type { PaymentState } from '../domain/types'
import { makeQuickRule } from '../state/treasuryReducer'
import { buildCashFlowForecast, resolvePaymentWeek } from './cashflow'

describe('13-week cash-flow', () => {
  test('flags buffer breach in early weeks with clustered outflows', () => {
    const payments = defaultPayments()
    const forecast = buildCashFlowForecast(payments, defaultRules())
    const week2 = forecast.weeks.find((w) => w.week === 2)
    expect(week2).toBeDefined()
    expect(week2!.outflowRub).toBeGreaterThan(0)
    const anyBreach = forecast.weeks.some((w) => w.bufferBreach)
    expect(anyBreach).toBe(true)
  })

  test('vendor deferral shifts pending steel trade payment forward', () => {
    const payments = defaultPayments()
    const rules = [...defaultRules(), makeQuickRule('steel_defer')]
    const steel = payments.find((p) => p.invoice.vendor === 'СтальТрейд' && p.invoice.id === 'pay-1')!
    const baseWeek = resolvePaymentWeek(steel, defaultRules())
    const deferredWeek = resolvePaymentWeek(steel, rules)
    expect(deferredWeek).toBeGreaterThan(baseWeek!)
  })

  test('hold removes payment from outflows', () => {
    const payments = defaultPayments().map((p) =>
      p.invoice.id === 'pay-6' ? { ...p, decision: 'hold' as const } : p,
    )
    const before = buildCashFlowForecast(defaultPayments(), defaultRules())
    const after = buildCashFlowForecast(payments, defaultRules())
    const sumBefore = before.weeks.reduce((s, w) => s + w.outflowRub, 0)
    const sumAfter = after.weeks.reduce((s, w) => s + w.outflowRub, 0)
    expect(sumAfter).toBeLessThan(sumBefore)
  })

  test('shift moves outflow between weeks', () => {
    const payments: PaymentState[] = defaultPayments().map((p) =>
      p.invoice.id === 'pay-6'
        ? { ...p, decision: 'shifted', shiftToWeek: 8 }
        : p,
    )
    const forecast = buildCashFlowForecast(payments, defaultRules())
    expect(forecast.weeks.find((w) => w.week === 3)!.outflowRub).toBeLessThan(
      buildCashFlowForecast(defaultPayments(), defaultRules()).weeks.find((w) => w.week === 3)!
        .outflowRub,
    )
    expect(forecast.weeks.find((w) => w.week === 8)!.outflowRub).toBeGreaterThan(0)
  })
})