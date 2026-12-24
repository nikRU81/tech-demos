import type { AgentResult, PaymentEvaluation, PaymentState, TreasuryRule } from '@/domain/types'
import {
  getActiveRules,
  getCustomReviewRules,
  getMaxSinglePaymentRub,
  ruleAppliesToPayment,
} from '../rules'

function worst(a: 'pass' | 'warn' | 'block', b: 'pass' | 'warn' | 'block') {
  const rank = { pass: 0, warn: 1, block: 2 }
  return rank[a] >= rank[b] ? a : b
}

export function runTreasurerAgent(
  payment: PaymentState,
  partial: Pick<PaymentEvaluation, 'agents' | 'compositeFlag'>,
  rules: TreasuryRule[],
): AgentResult {
  const inv = payment.invoice
  const steps: AgentResult['steps'] = []
  const appliedRuleIds: string[] = []
  let verdict: 'pass' | 'warn' | 'block' = 'pass'

  steps.push({
    id: 'register',
    label: 'Формирование реестра платежей',
    detail: `Позиция ${inv.invoiceNumber} включена в очередь на согласование`,
    outcome: 'pass',
  })

  for (const rule of getActiveRules(rules)) {
    if (rule.kind === 'max_single_payment') {
      appliedRuleIds.push(rule.id)
      if (inv.amountRub > Number(rule.params.amountRub)) {
        steps.push({
          id: 'max-pay',
          label: 'Порог единичного платежа',
          detail: `Сумма ${formatMoney(inv.amountRub)} выше лимита ${formatMoney(Number(rule.params.amountRub))}`,
          outcome: 'warn',
        })
        verdict = worst(verdict, 'warn')
      }
    }
  }

  for (const rule of getCustomReviewRules(rules)) {
    if (!ruleAppliesToPayment(rule, inv.vendor, inv.category)) continue
    appliedRuleIds.push(rule.id)
    steps.push({
      id: `treasury-custom-${rule.id}`,
      label: 'Память правил — доп. согласование',
      detail: rule.label,
      outcome: 'warn',
    })
    verdict = worst(verdict, 'warn')
  }

  const maxPay = getMaxSinglePaymentRub(rules)
  if (maxPay != null && inv.amountRub > maxPay && !steps.some((s) => s.id === 'max-pay')) {
    steps.push({
      id: 'max-pay',
      label: 'Порог единичного платежа',
      detail: 'Требуется расширенное согласование',
      outcome: 'warn',
    })
    verdict = worst(verdict, 'warn')
  }

  if (partial.agents.primary.verdict === 'block' || partial.agents.limits.verdict === 'block') {
    steps.push({
      id: 'upstream',
      label: 'Сводка агентов задачи',
      detail: 'Есть блокирующие замечания смежных агентов',
      outcome: 'block',
    })
    verdict = 'block'
  } else if (
    partial.agents.primary.verdict === 'warn' ||
    partial.agents.limits.verdict === 'warn'
  ) {
    steps.push({
      id: 'upstream',
      label: 'Сводка агентов задачи',
      detail: 'Замечания смежных агентов — рекомендуем отложить или сдвинуть',
      outcome: 'warn',
    })
    verdict = worst(verdict, 'warn')
  } else {
    steps.push({
      id: 'upstream',
      label: 'Сводка агентов задачи',
      detail: 'Смежные проверки без замечаний',
      outcome: 'pass',
    })
  }

  steps.push({
    id: 'gate',
    label: 'Approval Gate',
    detail:
      payment.decision === 'approved'
        ? 'Исполнение разрешено руководителем'
        : 'Исполнение заблокировано до решения финансового директора',
    outcome: payment.decision === 'approved' ? 'pass' : 'warn',
  })

  if (payment.decision !== 'approved') {
    verdict = worst(verdict, 'warn')
  }

  const recommendation =
    verdict === 'block'
      ? 'Не включать в оплату до устранения блокировок'
      : payment.decision === 'hold'
        ? 'На удержании казначеем'
        : payment.decision === 'shifted'
          ? `Рекомендован перенос на Н${payment.shiftToWeek}`
          : partial.compositeFlag === 'review'
            ? 'Согласовать с условием сдвига или отсрочки'
            : 'Готов к одобрению'

  return {
    agentId: 'treasurer',
    verdict,
    summary: recommendation,
    steps,
    appliedRuleIds: [...new Set(appliedRuleIds)],
  }
}

export function treasurerPriorityFromEval(
  payment: PaymentState,
  compositeFlag: PaymentEvaluation['compositeFlag'],
): number {
  const inv = payment.invoice
  if (compositeFlag === 'blocked') return 5
  if (inv.category === 'Энергия') return 2
  if (inv.amountRub >= 5_000_000) return 4
  if (compositeFlag === 'review') return 3
  return 1
}

function formatMoney(n: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(n)
}