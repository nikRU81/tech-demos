import { OPENING_CASH_RUB, WEEKLY_INFLOWS_RUB } from '@/domain/seed'
import type { CashFlowForecast, PaymentState, TreasuryRule, WeekForecastRow } from '@/domain/types'
import { getMinCashBufferRub, getVendorDeferralDays } from './rules'

const WEEKS = 13

export function resolvePaymentWeek(
  payment: PaymentState,
  rules: TreasuryRule[],
): number | null {
  if (payment.decision === 'hold') return null
  if (payment.decision === 'shifted' && payment.shiftToWeek != null) {
    return payment.shiftToWeek
  }
  let week = payment.invoice.plannedWeek
  if (payment.decision === 'pending') {
    const deferDays = getVendorDeferralDays(rules, payment.invoice.vendor)
    if (deferDays != null) {
      week = Math.min(WEEKS, week + Math.ceil(deferDays / 7))
    }
  }
  return week
}

export function paymentCountsInForecast(payment: PaymentState): boolean {
  return payment.decision !== 'hold'
}

export function computeWeekOutflows(
  payments: PaymentState[],
  rules: TreasuryRule[],
  week: number,
): number {
  let total = 0
  for (const p of payments) {
    if (!paymentCountsInForecast(p)) continue
    const w = resolvePaymentWeek(p, rules)
    if (w !== week) continue
    total += p.invoice.amountRub
  }
  return total
}

export function buildCashFlowForecast(
  payments: PaymentState[],
  rules: TreasuryRule[],
): CashFlowForecast {
  const minBufferRub = getMinCashBufferRub(rules)
  let closing = OPENING_CASH_RUB
  const weeks: WeekForecastRow[] = []

  for (let w = 1; w <= WEEKS; w++) {
    const inflowRub = WEEKLY_INFLOWS_RUB[w - 1] ?? 0
    const outflowRub = computeWeekOutflows(payments, rules, w)
    closing = closing + inflowRub - outflowRub
    weeks.push({
      week: w,
      label: `Н${w}`,
      inflowRub,
      outflowRub,
      closingRub: closing,
      cashGap: closing < 0,
      bufferBreach: closing < minBufferRub,
    })
  }

  return { openingRub: OPENING_CASH_RUB, minBufferRub, weeks }
}