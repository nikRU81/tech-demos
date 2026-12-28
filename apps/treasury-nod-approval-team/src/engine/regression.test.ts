import { describe, expect, test } from 'bun:test'
import { defaultPayments, defaultRules } from '../domain/seed'
import type { PaymentState, TreasuryRule } from '../domain/types'
import { exportApprovedPaymentsCsv } from '../features/export/csv'
import { ruleFromCustomLabel } from './customRuleParser'
import { buildCashFlowForecast, resolveAllPaymentWeeks } from './cashflow'
import { evaluateAll } from './orchestrator'
import { getActDiscrepancyMaxPct, getMinCashBufferRub } from './rules'
import { makeQuickRule, treasuryReducer, createInitialState } from '../state/treasuryReducer'

function withRuleToggled(rules: TreasuryRule[], ruleId: string): TreasuryRule[] {
  return rules.map((r) => (r.id === ruleId ? { ...r, active: false } : r))
}

describe('PR review regressions', () => {
  test('approved payment keeps manual shift week in forecast and CSV', () => {
    const rules = defaultRules()
    const payments: PaymentState[] = defaultPayments().map((p) =>
      p.invoice.id === 'pay-5'
        ? { ...p, decision: 'approved', shiftToWeek: 8 }
        : p,
    )
    const weekById = resolveAllPaymentWeeks(payments, rules)
    expect(weekById['pay-5']).toBe(8)
    const week8 = buildCashFlowForecast(payments, rules).weeks.find((w) => w.week === 8)
    expect(week8!.outflowRub).toBeGreaterThanOrEqual(6_800_000)
    const csv = exportApprovedPaymentsCsv(payments, rules)
    expect(csv).toContain(';8;')
    expect(csv).toContain(';6800000;')
  })

  test('approved payment keeps vendor deferral week', () => {
    const rules = [...defaultRules(), makeQuickRule('steel_defer')]
    const payments: PaymentState[] = defaultPayments().map((p) =>
      p.invoice.id === 'pay-1' ? { ...p, decision: 'approved', shiftToWeek: null } : p,
    )
    const weekById = resolveAllPaymentWeeks(payments, rules)
    expect(weekById['pay-1']).toBe(7)
  })

  test('toggling off act, buffer, and max-pay rules removes their thresholds', () => {
    let rules = withRuleToggled(defaultRules(), 'rule-act')
    expect(getActDiscrepancyMaxPct(rules)).toBeNull()
    const pay13Off = evaluateAll(defaultPayments(), rules)['pay-13']
    const pay13On = evaluateAll(defaultPayments(), defaultRules())['pay-13']
    expect(pay13On.agents.primary.verdict).toBe('block')
    expect(pay13Off.agents.primary.verdict).not.toBe('block')

    rules = withRuleToggled(defaultRules(), 'rule-buffer')
    expect(getMinCashBufferRub(rules)).toBeNull()
    const forecast = buildCashFlowForecast(defaultPayments(), rules)
    expect(forecast.minBufferRub).toBeNull()
    expect(forecast.weeks.every((w) => !w.bufferBreach)).toBe(true)

    rules = withRuleToggled(defaultRules(), 'rule-max-pay')
    const big = defaultPayments().find((p) => p.invoice.id === 'pay-6')!
    const ev = evaluateAll(defaultPayments(), rules)[big.invoice.id]
    expect(ev.agents.treasurer.steps.some((s) => s.id === 'max-pay')).toBe(false)
  })

  test('holding duplicate unblocks the original invoice', () => {
    const rules = defaultRules()
    const payments = defaultPayments().map((p) =>
      p.invoice.id === 'pay-2' ? { ...p, decision: 'hold' as const, shiftToWeek: null } : p,
    )
    expect(evaluateAll(payments, rules)['pay-1'].agents.primary.verdict).toBe('pass')
    expect(evaluateAll(payments, rules)['pay-2'].agents.primary.verdict).toBe('pass')
  })

  test('energy gap rule shifts energy payments out of stressed weeks when active', () => {
    const rulesOn = defaultRules()
    const rulesOff = withRuleToggled(defaultRules(), 'rule-defer-energy')
    const payments = defaultPayments()
    const onWeek = resolveAllPaymentWeeks(payments, rulesOn)['pay-4']
    const offWeek = resolveAllPaymentWeeks(payments, rulesOff)['pay-4']
    expect(onWeek).not.toBeNull()
    expect(offWeek).not.toBeNull()
    expect(onWeek!).toBeGreaterThanOrEqual(offWeek!)
  })

  test('custom label parser creates enforceable treasury rules', () => {
    const parsed = ruleFromCustomLabel('x', 'Снизить неснижаемый остаток до 10 млн ₽')
    expect(parsed.kind).toBe('min_cash_buffer')
    expect(parsed.params.amountRub).toBe(10_000_000)

    const fallback = ruleFromCustomLabel('y', 'Всегда согласовывать поставщика «РемТех Урал»')
    expect(fallback.kind).toBe('custom_review')
    const ev = evaluateAll(defaultPayments(), [...defaultRules(), fallback])['pay-9']
    expect(ev.agents.primary.steps.some((s) => s.id === 'custom-y')).toBe(true)
  })

  test('reducer approve after shift preserves effective week via state recompute', () => {
    let state = createInitialState()
    state = treasuryReducer(state, { type: 'shift', paymentId: 'pay-5', week: 8 })
    state = treasuryReducer(state, { type: 'approve', paymentId: 'pay-5' })
  const weekById = resolveAllPaymentWeeks(state.payments, state.rules)
    expect(weekById['pay-5']).toBe(8)
  })
})