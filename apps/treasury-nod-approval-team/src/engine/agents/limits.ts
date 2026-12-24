import { BUDGET_LIMITS_RUB } from '@/domain/seed'
import type { AgentResult, PaymentState, TreasuryRule } from '@/domain/types'
import { baseWeekBeforeEnergy, buildCashFlowForecast, resolvePaymentWeek } from '../cashflow'
import {
  getMinCashBufferRub,
  getActiveRules,
  getActiveEnergyGapDeferRule,
  getVendorDeferralForbidRule,
  isEnergyGapDeferForbidden,
} from '../rules'
import { invoiceBudgetKey } from './primary'

function worst(a: 'pass' | 'warn' | 'block', b: 'pass' | 'warn' | 'block') {
  const rank = { pass: 0, warn: 1, block: 2 }
  return rank[a] >= rank[b] ? a : b
}

export function runLimitsAgent(
  payment: PaymentState,
  allPayments: PaymentState[],
  rules: TreasuryRule[],
  weekById: Record<string, number | null>,
): AgentResult {
  const inv = payment.invoice
  const steps: AgentResult['steps'] = []
  const appliedRuleIds: string[] = []
  let verdict: 'pass' | 'warn' | 'block' = 'pass'

  const bufferRule = getActiveRules(rules).find((r) => r.kind === 'min_cash_buffer')
  if (bufferRule) appliedRuleIds.push(bufferRule.id)

  const key = invoiceBudgetKey(inv)
  const limit = BUDGET_LIMITS_RUB[key] ?? 0
  const spent = allPayments
    .filter((p) => invoiceBudgetKey(p.invoice) === key && p.decision !== 'hold')
    .reduce((s, p) => s + p.invoice.amountRub, 0)

  if (limit > 0 && spent > limit) {
    steps.push({
      id: 'budget',
      label: 'Лимит статьи бюджета завода',
      detail: `Нарастающий итог ${formatRub(spent)} при лимите ${formatRub(limit)}`,
      outcome: 'block',
    })
    verdict = 'block'
  } else if (limit > 0 && spent > limit * 0.92) {
    steps.push({
      id: 'budget',
      label: 'Лимит статьи бюджета завода',
      detail: `Загрузка ${Math.round((spent / limit) * 100)}% лимита`,
      outcome: 'warn',
    })
    verdict = worst(verdict, 'warn')
  } else {
    steps.push({
      id: 'budget',
      label: 'Лимит статьи бюджета завода',
      detail: limit ? `В пределах лимита ${formatRub(limit)}` : 'Статья без жёсткого лимита',
      outcome: 'pass',
    })
  }

  const forbidVendorDefer = getVendorDeferralForbidRule(rules, inv.vendor)
  if (forbidVendorDefer) {
    appliedRuleIds.push(forbidVendorDefer.id)
    steps.push({
      id: 'vendor-defer-forbid',
      label: 'Запрет отсрочки по поставщику',
      detail: forbidVendorDefer.label,
      outcome: 'pass',
    })
  }

  const preEnergyWeek = baseWeekBeforeEnergy(payment, rules)
  const week = resolvePaymentWeek(payment, weekById) ?? inv.plannedWeek
  const energyRule = getActiveRules(rules).find(
    (r) => r.kind === 'energy_gap_defer' && r.params.forbidden !== true,
  )
  if (isEnergyGapDeferForbidden(rules)) {
    const forbidEnergy = getActiveEnergyGapDeferRule(rules)
    if (forbidEnergy && inv.category.toLowerCase().includes('энерг')) {
      appliedRuleIds.push(forbidEnergy.id)
      steps.push({
        id: 'energy-defer-forbid',
        label: 'Отсрочка энергоплатежей запрещена',
        detail: forbidEnergy.label,
        outcome: 'pass',
      })
    }
  }
  if (
    energyRule &&
    preEnergyWeek != null &&
    week > preEnergyWeek &&
    inv.category.toLowerCase().includes('энерг')
  ) {
    appliedRuleIds.push(energyRule.id)
    steps.push({
      id: 'energy-defer',
      label: 'Отсрочка энергоплатежа при разрыве',
      detail: `Сдвиг с Н${preEnergyWeek} на Н${week} по правилу «${energyRule.label}»`,
      outcome: 'warn',
    })
    verdict = worst(verdict, 'warn')
  }

  const forecast = buildCashFlowForecast(allPayments, rules)
  const weekRow = forecast.weeks.find((w) => w.week === week)
  const minBuffer = getMinCashBufferRub(rules)

  if (weekRow?.cashGap) {
    steps.push({
      id: 'gap',
      label: 'Прогноз ДДС на 13 недель',
      detail: `Платёж в Н${week} уводит остаток в отрицательную зону`,
      outcome: 'block',
    })
    verdict = worst(verdict, 'block')
  } else if (weekRow?.bufferBreach && minBuffer != null) {
    steps.push({
      id: 'gap',
      label: 'Прогноз ДДС на 13 недель',
      detail: `Остаток Н${week} ниже неснижаемого (${formatRub(minBuffer)})`,
      outcome: 'warn',
    })
    verdict = worst(verdict, 'warn')
  } else {
    steps.push({
      id: 'gap',
      label: 'Прогноз ДДС на 13 недель',
      detail: `Неделя Н${week} без кассового разрыва`,
      outcome: 'pass',
    })
  }

  const summary =
    verdict === 'pass'
      ? 'Лимиты и прогноз в допуске'
      : verdict === 'warn'
        ? 'Риск по лимиту или буферу ликвидности'
        : 'Превышение лимита или кассовый разрыв'

  return {
    agentId: 'limits',
    verdict,
    summary,
    steps,
    appliedRuleIds,
  }
}

function formatRub(n: number): string {
  return `${Math.round(n / 1_000_000)} млн ₽`
}