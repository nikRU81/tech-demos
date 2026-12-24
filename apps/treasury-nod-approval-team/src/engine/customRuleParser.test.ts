import { describe, expect, test } from 'bun:test'
import { defaultPayments, defaultRules } from '../domain/seed'
import { ruleFromCustomLabel } from './customRuleParser'
import { evaluateAll } from './orchestrator'
import { resolveAllPaymentWeeks } from './cashflow'
import { makeQuickRule } from '../state/treasuryReducer'

describe('custom rule parser', () => {
  test('parses vendor deferral from natural language', () => {
    const rule = ruleFromCustomLabel('a', 'Отсрочка поставщику «СтальТрейд» 45 дней')
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.vendor).toBe('СтальТрейд')
    expect(rule.params.days).toBe(45)
  })

  test('parses max single payment limit', () => {
    const rule = ruleFromCustomLabel('b', 'Единичный платёж свыше 3 млн ₽')
    expect(rule.kind).toBe('max_single_payment')
    expect(rule.params.amountRub).toBe(3_000_000)
  })

  test('energy deferral respects duration from label (7 days)', () => {
    const rule = ruleFromCustomLabel('e', 'Отсрочка по энергоснабжению до 7 дней')
    expect(rule.kind).toBe('energy_gap_defer')
    expect(rule.params.maxDays).toBe(7)
    expect(rule.params.maxWeekShift).toBe(1)
  })

  test('energy deferral defaults when duration omitted', () => {
    const rule = ruleFromCustomLabel('e2', 'Отсрочка по энергоснабжению при разрыве')
    expect(rule.params.maxDays).toBe(14)
    expect(rule.params.maxWeekShift).toBe(2)
  })

  test('negated vendor deferral forbids deferral instead of granting it', () => {
    const rule = ruleFromCustomLabel('n', 'Не давать отсрочку «СтальТрейд» 30 дней')
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.forbidden).toBe(true)
    expect(rule.params.days).toBe(0)

    const rules = [
      ...defaultRules(),
      makeQuickRule('steel_defer'),
      rule,
    ]
    const withDeferOnly = resolveAllPaymentWeeks(defaultPayments(), [
      ...defaultRules(),
      makeQuickRule('steel_defer'),
    ])['pay-1']
    const withForbid = resolveAllPaymentWeeks(defaultPayments(), rules)['pay-1']
    expect(withDeferOnly!).toBeGreaterThan(2)
    expect(withForbid).toBe(2)
  })

  test('unrecognized phrase does not flag all payments for review', () => {
    const rule = ruleFromCustomLabel('u', 'Согласовать с директором')
    expect(rule.kind).toBe('custom_note')
    expect(rule.params.enforceReview).toBe(false)

    const evaluations = evaluateAll(defaultPayments(), [...defaultRules(), rule])
    const flagged = Object.values(evaluations).filter(
      (ev) => ev.compositeFlag === 'review' && ev.agents.primary.steps.some((s) => s.id === 'custom-u'),
    )
    expect(flagged.length).toBe(0)
  })
})