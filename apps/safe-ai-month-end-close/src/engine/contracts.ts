import { applyBps, type Kopecks } from './money'
import type { AppliedTerms, ContractRule } from './types'

export function isRuleActive(rule: ContractRule, cutoffDate: string): boolean {
  if (rule.effectiveFrom > cutoffDate) return false
  if (rule.effectiveTo !== null && rule.effectiveTo < cutoffDate) return false
  return true
}

export function resolveRule(
  rules: ContractRule[],
  counterparty: string,
  cutoffDate: string,
): ContractRule {
  const active = rules
    .filter((rule) => rule.counterparty === counterparty && isRuleActive(rule, cutoffDate))
    .sort((left, right) => {
      if (left.effectiveFrom !== right.effectiveFrom) {
        return left.effectiveFrom < right.effectiveFrom ? 1 : -1
      }
      if (left.signedOn !== right.signedOn) {
        return left.signedOn < right.signedOn ? 1 : -1
      }
      return left.id < right.id ? 1 : -1
    })

  const winner = active[0]
  if (!winner) {
    throw new Error(`Нет действующего договора для ${counterparty} на ${cutoffDate}`)
  }
  return winner
}

export function baseRuleFor(rules: ContractRule[], counterparty: string): ContractRule {
  const base = rules.find((rule) => rule.counterparty === counterparty && rule.kind === 'base')
  if (!base) {
    throw new Error(`Нет базового договора для ${counterparty}`)
  }
  return base
}

export function applyTerms(
  rules: ContractRule[],
  counterparty: string,
  cutoffDate: string,
  netKopecks: Kopecks,
): AppliedTerms {
  const rule = resolveRule(rules, counterparty, cutoffDate)
  const baseRule = baseRuleFor(rules, counterparty)
  const rebateKopecks = applyBps(netKopecks, rule.rebateBps)
  const volumeDiscountKopecks = applyBps(netKopecks, rule.volumeDiscountBps)
  const baseRebateKopecks = applyBps(netKopecks, baseRule.rebateBps)
  const baseVolumeDiscountKopecks = applyBps(netKopecks, baseRule.volumeDiscountBps)
  const applied = rebateKopecks + volumeDiscountKopecks
  const baseApplied = baseRebateKopecks + baseVolumeDiscountKopecks
  return {
    rule,
    baseRule,
    rebateKopecks,
    volumeDiscountKopecks,
    baseRebateKopecks,
    baseVolumeDiscountKopecks,
    differenceVsBaseKopecks: applied - baseApplied,
  }
}

export function ruleKindLabel(kind: ContractRule['kind']): string {
  switch (kind) {
    case 'base':
      return 'Базовый договор'
    case 'amendment':
      return 'Допсоглашение'
    case 'side_letter':
      return 'Дополнительное письмо'
    default: {
      const exhaustive: never = kind
      return exhaustive
    }
  }
}
