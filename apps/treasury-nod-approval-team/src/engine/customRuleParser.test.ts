import { describe, expect, test } from 'bun:test'
import { defaultPayments, defaultRules } from '../domain/seed'
import {
  parseDeferralDurationDays,
  ruleFromCustomLabel,
} from './customRuleParser'
import { evaluateAll } from './orchestrator'
import { resolveAllPaymentWeeks } from './cashflow'
import { getVendorDeferralForbidRule } from './rules'
import { makeQuickRule } from '../state/treasuryReducer'
import type { TreasuryRule } from '@/domain/types'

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

  test('vendor in quotes with энерг in name is vendor_deferral, not energy_gap_defer', () => {
    const rule = ruleFromCustomLabel('v', 'Отсрочка поставщику «РегионЭнерго» 30 дней')
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.vendor).toBe('РегионЭнерго')
    expect(rule.params.days).toBe(30)
  })

  test('negated quoted vendor is vendor ban, not energy-wide ban', () => {
    const rule = ruleFromCustomLabel('n1', 'Не давать отсрочку «РегионЭнерго»')
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.forbidden).toBe(true)
    expect(rule.params.vendor).toBe('РегионЭнерго')
  })

  test('negated vendor deferral forbids deferral instead of granting it', () => {
    const rule = ruleFromCustomLabel('n', 'Не давать отсрочку «СтальТрейд» 30 дней')
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.forbidden).toBe(true)
    expect(rule.params.days).toBe(0)

    const rules = [...defaultRules(), makeQuickRule('steel_defer'), rule]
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
      (ev) =>
        ev.compositeFlag === 'review' &&
        ev.agents.primary.steps.some((s) => s.id === 'custom-u'),
    )
    expect(flagged.length).toBe(0)
  })

  test('plant-only policy becomes custom_note', () => {
    const rule = ruleFromCustomLabel('p', 'Завод №1 на проверку')
    expect(rule.kind).toBe('custom_note')
  })

  test('duration parser edge cases', () => {
    expect(parseDeferralDurationDays('до 0 дней')).toBe(0)
    expect(parseDeferralDurationDays('отсрочка 7,5 дней')).toBe(7.5)
    expect(parseDeferralDurationDays('отсрочка 2 недели и 3 дня')).toBe(17)
    expect(parseDeferralDurationDays('на неделю')).toBe(7)
    expect(parseDeferralDurationDays('две недели')).toBe(14)
    expect(parseDeferralDurationDays('три недели')).toBe(21)
  })

  test('zero-day energy deferral does not force a week shift', () => {
    const rule = ruleFromCustomLabel('z', 'Отсрочка по энергоснабжению до 0 дней')
    expect(rule.params.maxDays).toBe(0)
    expect(rule.params.maxWeekShift).toBe(0)
  })

  test('getVendorDeferralForbidRule respects later deferral override', () => {
    const ban = ruleFromCustomLabel('b', 'Не давать отсрочку «СтальТрейд» 30 дней')
    const grant: TreasuryRule = {
      id: 'g',
      label: 'Отсрочка «СтальТрейд» 10 дней',
      active: true,
      kind: 'vendor_deferral',
      params: { vendor: 'СтальТрейд', days: 10 },
    }
    expect(getVendorDeferralForbidRule([ban, grant], 'СтальТрейд')).toBeNull()
    expect(getVendorDeferralForbidRule([grant, ban], 'СтальТрейд')?.id).toBe('b')
  })

  test('straight-quoted vendor deferral matches known vendor', () => {
    const rule = ruleFromCustomLabel('q1', 'Отсрочка "СтальТрейд" 10 дней')
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.vendor).toBe('СтальТрейд')
    expect(rule.params.days).toBe(10)
  })

  test('unquoted vendor deferral matches dataset vendor', () => {
    const rule = ruleFromCustomLabel('q2', 'Отсрочка СтальТрейд 10 дней')
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.vendor).toBe('СтальТрейд')
    expect(rule.params.days).toBe(10)
  })

  test('straight-quoted negated vendor is vendor ban, not energy-wide', () => {
    const rule = ruleFromCustomLabel('q3', 'Не давать отсрочку "РегионЭнерго"')
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.forbidden).toBe(true)
    expect(rule.params.vendor).toBe('РегионЭнерго')
  })

  test('unquoted negated РегионЭнерго is vendor ban, not energy-wide', () => {
    const rule = ruleFromCustomLabel('q4', 'Не давать отсрочку РегионЭнерго')
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.forbidden).toBe(true)
    expect(rule.params.vendor).toBe('РегионЭнерго')
  })

  test('vendor compound duration uses full weeks and days', () => {
    expect(ruleFromCustomLabel('q5', 'Отсрочка «СтальТрейд» 2 недели и 3 дня').params.days).toBe(
      17,
    )
    expect(ruleFromCustomLabel('q6', 'Отсрочка "СтальТрейд" 2 недели и 3 дня').params.days).toBe(17)
    expect(ruleFromCustomLabel('q7', 'Отсрочка СтальТрейд 1 неделя 4 дня').params.days).toBe(11)
  })

  test('guillemet vendor deferral unchanged', () => {
    const rule = ruleFromCustomLabel('q8', 'Не давать отсрочку "СтальТрейд"')
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.vendor).toBe('СтальТрейд')
    expect(rule.params.forbidden).toBe(true)
  })

  test('supplier-only phrasing parses explicit days without отсрочка word', () => {
    expect(ruleFromCustomLabel('s1', 'Поставщику «СтальТрейд» 10 дней').params.days).toBe(10)
    expect(ruleFromCustomLabel('s2', 'Поставщику "СтальТрейд" 45 дней').params.days).toBe(45)
    expect(ruleFromCustomLabel('s3', 'Поставщику СтальТрейд 10 дней').params.days).toBe(10)
  })

  test('prefers known vendor quote when contract id is quoted first', () => {
    const rule = ruleFromCustomLabel(
      's4',
      'По договору «104-СТ» отсрочка поставщику «СтальТрейд» 10 дней',
    )
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.vendor).toBe('СтальТрейд')
    expect(rule.params.days).toBe(10)
  })

  test('english curly quotes resolve vendor', () => {
    const rule = ruleFromCustomLabel('s5', 'Отсрочка \u201cСтальТрейд\u201d 10 дней')
    expect(rule.kind).toBe('vendor_deferral')
    expect(rule.params.vendor).toBe('СтальТрейд')
    expect(rule.params.days).toBe(10)
  })
})

describe('energy shift with vendor ban', () => {
  test('pay-8 stays on planned week when vendor ban blocks energy shift (repro)', () => {
    const rules: TreasuryRule[] = [
      ...defaultRules(),
      {
        id: 'rule-buffer-100',
        label: 'Неснижаемый остаток 100 млн ₽',
        active: true,
        kind: 'min_cash_buffer',
        params: { amountRub: 100_000_000 },
      },
      ruleFromCustomLabel('ban-gas', 'Не давать отсрочку «ГазИндустрия» 30 дней'),
    ]
    const withoutBan = resolveAllPaymentWeeks(defaultPayments(), rules.slice(0, -1))['pay-8']
    const withBan = resolveAllPaymentWeeks(defaultPayments(), rules)['pay-8']
    expect(withoutBan).toBeGreaterThan(4)
    expect(withBan).toBe(4)
  })

  test('other energy payments still shift when one vendor is banned', () => {
    const rules: TreasuryRule[] = [
      ...defaultRules(),
      {
        id: 'rule-buffer-100',
        label: 'Неснижаемый остаток 100 млн ₽',
        active: true,
        kind: 'min_cash_buffer',
        params: { amountRub: 100_000_000 },
      },
      ruleFromCustomLabel('ban-gas', 'Не давать отсрочку «ГазИндустрия» 30 дней'),
    ]
    const pay4WithoutBan = resolveAllPaymentWeeks(defaultPayments(), rules.slice(0, -1))['pay-4']
    const pay4WithBan = resolveAllPaymentWeeks(defaultPayments(), rules)['pay-4']
    expect(pay4WithoutBan).not.toBeNull()
    expect(pay4WithBan).not.toBeNull()
    expect(pay4WithBan!).toBeGreaterThanOrEqual(pay4WithoutBan!)
  })
})