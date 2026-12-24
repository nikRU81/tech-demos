import type { PaymentEvaluation, PaymentState, TreasuryRule } from '@/domain/types'
import { runLimitsAgent } from './agents/limits'
import { runPrimaryAgent } from './agents/primary'
import { runTreasurerAgent, treasurerPriorityFromEval } from './agents/treasurer'
import { buildCashFlowForecast } from './cashflow'

function compositeFromAgents(
  primary: PaymentEvaluation['agents']['primary'],
  limits: PaymentEvaluation['agents']['limits'],
): PaymentEvaluation['compositeFlag'] {
  if (primary.verdict === 'block' || limits.verdict === 'block') return 'blocked'
  if (primary.verdict === 'warn' || limits.verdict === 'warn') return 'review'
  return 'ok'
}

export function evaluatePayment(
  payment: PaymentState,
  allPayments: PaymentState[],
  rules: TreasuryRule[],
): PaymentEvaluation {
  const primary = runPrimaryAgent(payment, allPayments, rules)
  const limits = runLimitsAgent(payment, allPayments, rules)
  const compositeFlag = compositeFromAgents(primary, limits)
  const partial = {
    agents: { primary, limits, treasurer: primary },
    compositeFlag,
  }
  const treasurer = runTreasurerAgent(payment, partial, rules)
  const treasurerPriority = treasurerPriorityFromEval(payment, compositeFlag)

  return {
    paymentId: payment.invoice.id,
    agents: { primary, limits, treasurer },
    compositeFlag,
    treasurerPriority,
    recommendation: treasurer.summary,
    gateOpen: false,
  }
}

export function evaluateAll(
  payments: PaymentState[],
  rules: TreasuryRule[],
): Record<string, PaymentEvaluation> {
  const out: Record<string, PaymentEvaluation> = {}
  for (const p of payments) {
    out[p.invoice.id] = evaluatePayment(p, payments, rules)
  }
  return out
}

export function recomputeWorkspace(
  payments: PaymentState[],
  rules: TreasuryRule[],
): {
  evaluations: Record<string, PaymentEvaluation>
  forecast: ReturnType<typeof buildCashFlowForecast>
} {
  return {
    evaluations: evaluateAll(payments, rules),
    forecast: buildCashFlowForecast(payments, rules),
  }
}