import { describe, expect, test } from 'bun:test'
import { ruleFromCustomLabel } from './customRuleParser'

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
})