import { resolveRule } from './contracts'
import { CONTRACT_RULES, COUNTERPARTY_FASTENER, COUNTERPARTY_FLEET, COUNTERPARTY_IC_SNAB, COUNTERPARTY_METAL } from './seed'
import type { ReplayCase, ReplayKind, ReplayReport } from './types'

const KINDS: ReplayKind[] = ['partial_payment', 'broken_accrual', 'intercompany']

const COUNTERPARTIES = [
  COUNTERPARTY_FASTENER,
  COUNTERPARTY_METAL,
  COUNTERPARTY_FLEET,
  COUNTERPARTY_IC_SNAB,
] as const

function kindLabel(kind: ReplayKind): string {
  switch (kind) {
    case 'partial_payment':
      return 'Частичная оплата'
    case 'broken_accrual':
      return 'Сломанное начисление'
    case 'intercompany':
      return 'Межгрупповое расхождение'
    default: {
      const exhaustive: never = kind
      return exhaustive
    }
  }
}

export function historicalCases(): ReplayCase[] {
  return Array.from({ length: 100 }, (_, index) => {
    const kind = KINDS[index % 3]
    const counterparty = COUNTERPARTIES[index % COUNTERPARTIES.length]
    const month = 9 + (index % 4)
    const period = `2026-${String(month).padStart(2, '0')}`
    const cutoffDate = `${period}-28`
    const requiresAmendment = counterparty === COUNTERPARTY_FASTENER || counterparty === COUNTERPARTY_METAL
    const expected = resolveRule(CONTRACT_RULES, counterparty, cutoffDate)
    return {
      id: `HC-${String(index + 1).padStart(3, '0')}`,
      kind,
      title: `${kindLabel(kind)} · ${counterparty}`,
      period,
      counterparty,
      requiresAmendment,
      expectedRuleId: expected.id,
      cutoffDate,
      netKopecks: 10_000_00 + index * 1_250_00,
    }
  })
}

export function runReplay(options: { brokenRule: boolean }): ReplayReport {
  const cases = historicalCases()
  const results = cases.map((item) => {
    const rules = options.brokenRule
      ? CONTRACT_RULES.filter((rule) => rule.kind === 'base')
      : CONTRACT_RULES
    const actual = resolveRule(rules, item.counterparty, item.cutoffDate)
    const passed = actual.id === item.expectedRuleId
    return {
      case: item,
      passed,
      actualRuleId: actual.id,
      detail: passed
        ? `Правило ${actual.id} совпало с эталоном`
        : `Ожидалось ${item.expectedRuleId}, получено ${actual.id}`,
    }
  })
  const passed = results.filter((item) => item.passed).length
  const failed = results.length - passed
  return {
    total: results.length,
    passed,
    failed,
    gateOpen: failed === 0,
    results,
  }
}

export function replayKindLabel(kind: ReplayKind): string {
  return kindLabel(kind)
}
