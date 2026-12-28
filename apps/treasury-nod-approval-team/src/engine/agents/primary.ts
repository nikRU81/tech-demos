import type { AgentResult, PaymentInvoice, PaymentState, TreasuryRule } from '@/domain/types'
import {
  getActDiscrepancyMaxPct,
  getActiveRules,
  getCustomReviewRules,
  ruleAppliesToPayment,
} from '../rules'

function worst(a: 'pass' | 'warn' | 'block', b: 'pass' | 'warn' | 'block') {
  const rank = { pass: 0, warn: 1, block: 2 }
  return rank[a] >= rank[b] ? a : b
}

function competingDuplicateCandidates(
  allPayments: PaymentState[],
  inv: PaymentInvoice,
): PaymentState[] {
  return allPayments.filter(
    (p) =>
      p.invoice.id !== inv.id &&
      p.decision !== 'hold' &&
      p.invoice.invoiceNumber === inv.invoiceNumber &&
      p.invoice.vendor === inv.vendor,
  )
}

export function runPrimaryAgent(
  payment: PaymentState,
  allPayments: PaymentState[],
  rules: TreasuryRule[],
): AgentResult {
  const inv = payment.invoice
  const steps: AgentResult['steps'] = []
  const appliedRuleIds: string[] = []
  let verdict: 'pass' | 'warn' | 'block' = 'pass'

  if (payment.decision === 'hold') {
    steps.push({
      id: 'dup',
      label: 'Проверка дубликата счёта',
      detail: 'Платёж на удержании — проверка дубликата не применяется',
      outcome: 'pass',
    })
  } else {
    const dup = competingDuplicateCandidates(allPayments, inv)
    if (dup.length > 0) {
      steps.push({
        id: 'dup',
        label: 'Проверка дубликата счёта',
        detail: `Найден повтор номера ${inv.invoiceNumber} у поставщика ${inv.vendor}`,
        outcome: 'block',
      })
      verdict = 'block'
    } else {
      steps.push({
        id: 'dup',
        label: 'Проверка дубликата счёта',
        detail: 'Уникальный номер в реестре входящих',
        outcome: 'pass',
      })
    }
  }

  const priceDelta =
    inv.contractPriceRub === 0
      ? 0
      : ((inv.amountRub - inv.contractPriceRub) / inv.contractPriceRub) * 100
  if (priceDelta > 0.5) {
    steps.push({
      id: 'price',
      label: 'Сверка с договорной ценой',
      detail: `Отклонение +${priceDelta.toFixed(1)}% к спецификации`,
      outcome: priceDelta > 3 ? 'block' : 'warn',
    })
    verdict = worst(verdict, priceDelta > 3 ? 'block' : 'warn')
  } else {
    steps.push({
      id: 'price',
      label: 'Сверка с договорной ценой',
      detail: 'Цена в пределах договора',
      outcome: 'pass',
    })
  }

  const actPct =
    inv.amountRub === 0
      ? 0
      : (Math.abs(inv.amountRub - inv.actAmountRub) / inv.amountRub) * 100
  const maxAct = getActDiscrepancyMaxPct(rules)
  const actRule = getActiveRules(rules).find((r) => r.kind === 'act_discrepancy_block')
  if (actRule) appliedRuleIds.push(actRule.id)

  if (maxAct == null) {
    steps.push({
      id: 'act',
      label: 'Подтверждение акта отгрузки',
      detail: 'Контроль расхождения акта отключён в памяти правил',
      outcome: 'pass',
    })
  } else if (actPct > maxAct) {
    steps.push({
      id: 'act',
      label: 'Подтверждение акта отгрузки',
      detail: `Расхождение счёта и акта ${actPct.toFixed(1)}% (порог ${maxAct}%)`,
      outcome: 'block',
    })
    verdict = 'block'
  } else if (actPct > 0) {
    steps.push({
      id: 'act',
      label: 'Подтверждение акта отгрузки',
      detail: `Незначительное расхождение ${actPct.toFixed(1)}%`,
      outcome: 'warn',
    })
    verdict = worst(verdict, 'warn')
  } else {
    steps.push({
      id: 'act',
      label: 'Подтверждение акта отгрузки',
      detail: 'Акт и счёт совпадают',
      outcome: 'pass',
    })
  }

  if (!inv.deliveryConfirmed) {
    steps.push({
      id: 'delivery',
      label: 'Статус поставки',
      detail: 'Нет подтверждения приёмки на складе',
      outcome: 'warn',
    })
    verdict = worst(verdict, 'warn')
  } else {
    steps.push({
      id: 'delivery',
      label: 'Статус поставки',
      detail: 'Поставка подтверждена',
      outcome: 'pass',
    })
  }

  if (!inv.vendorCompliant) {
    steps.push({
      id: 'vendor',
      label: 'Комплаенс поставщика',
      detail: 'Просрочена актуализация анкеты контрагента',
      outcome: 'warn',
    })
    verdict = worst(verdict, 'warn')
  } else {
    steps.push({
      id: 'vendor',
      label: 'Комплаенс поставщика',
      detail: 'Поставщик в реестре одобренных',
      outcome: 'pass',
    })
  }

  for (const rule of getCustomReviewRules(rules)) {
    if (ruleAppliesToPayment(rule, inv.vendor, inv.category)) {
      appliedRuleIds.push(rule.id)
      steps.push({
        id: `custom-${rule.id}`,
        label: 'Пользовательское правило',
        detail: rule.label,
        outcome: 'warn',
      })
      verdict = worst(verdict, 'warn')
    }
  }

  const summary =
    verdict === 'pass'
      ? 'Первичные документы в норме'
      : verdict === 'warn'
        ? 'Есть замечания по первичке'
        : 'Блок по первичным документам'

  return {
    agentId: 'primary',
    verdict,
    summary,
    steps,
    appliedRuleIds,
  }
}

export function invoiceBudgetKey(inv: PaymentInvoice): string {
  return `${inv.plantId}:${inv.budgetArticle}`
}