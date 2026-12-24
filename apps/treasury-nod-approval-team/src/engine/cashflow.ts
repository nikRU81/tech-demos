import { OPENING_CASH_RUB, WEEKLY_INFLOWS_RUB } from '@/domain/seed'
import type { CashFlowForecast, PaymentState, TreasuryRule, WeekForecastRow } from '@/domain/types'
import {
  getEnergyGapDeferWeeks,
  getMinCashBufferRub,
  getVendorDeferralDays,
  getVendorDeferralForbidRule,
} from './rules'

const WEEKS = 13

export function paymentCountsInForecast(payment: PaymentState): boolean {
  return payment.decision !== 'hold'
}

export function baseWeekBeforeEnergy(
  payment: PaymentState,
  rules: TreasuryRule[],
): number | null {
  if (payment.decision === 'hold') return null
  if (payment.shiftToWeek != null) return payment.shiftToWeek

  let week = payment.invoice.plannedWeek
  const deferDays = getVendorDeferralDays(rules, payment.invoice.vendor)
  if (deferDays != null && deferDays > 0) {
    week = Math.min(WEEKS, week + Math.ceil(deferDays / 7))
  }
  return week
}

function forecastFromWeekMap(
  payments: PaymentState[],
  rules: TreasuryRule[],
  weekById: Record<string, number | null>,
): CashFlowForecast {
  const minBufferRub = getMinCashBufferRub(rules)
  let closing = OPENING_CASH_RUB
  const weeks: WeekForecastRow[] = []

  for (let w = 1; w <= WEEKS; w++) {
    const inflowRub = WEEKLY_INFLOWS_RUB[w - 1] ?? 0
    let outflowRub = 0
    for (const p of payments) {
      if (!paymentCountsInForecast(p)) continue
      if (weekById[p.invoice.id] === w) outflowRub += p.invoice.amountRub
    }
    closing = closing + inflowRub - outflowRub
    weeks.push({
      week: w,
      label: `Н${w}`,
      inflowRub,
      outflowRub,
      closingRub: closing,
      cashGap: closing < 0,
      bufferBreach: minBufferRub != null && closing < minBufferRub,
    })
  }

  return { openingRub: OPENING_CASH_RUB, minBufferRub, weeks }
}

export function resolveAllPaymentWeeks(
  payments: PaymentState[],
  rules: TreasuryRule[],
): Record<string, number | null> {
  const weekById: Record<string, number | null> = {}
  for (const p of payments) {
    weekById[p.invoice.id] = baseWeekBeforeEnergy(p, rules)
  }

  const energyShift = getEnergyGapDeferWeeks(rules)
  if (energyShift == null || energyShift <= 0) return weekById

  const preliminary = forecastFromWeekMap(payments, rules, weekById)
  const stressedWeeks = new Set(
    preliminary.weeks.filter((w) => w.cashGap || w.bufferBreach).map((w) => w.week),
  )

  for (const p of payments) {
    if (p.decision === 'hold' || p.shiftToWeek != null) continue
    if (!p.invoice.category.toLowerCase().includes('энерг')) continue
    if (getVendorDeferralForbidRule(rules, p.invoice.vendor)) continue
    const week = weekById[p.invoice.id]
    if (week == null || !stressedWeeks.has(week)) continue
    weekById[p.invoice.id] = Math.min(WEEKS, week + energyShift)
  }

  return weekById
}

export function resolvePaymentWeek(
  payment: PaymentState,
  weekById: Record<string, number | null>,
): number | null {
  return weekById[payment.invoice.id] ?? null
}

export function buildCashFlowForecast(
  payments: PaymentState[],
  rules: TreasuryRule[],
): CashFlowForecast {
  const weekById = resolveAllPaymentWeeks(payments, rules)
  return forecastFromWeekMap(payments, rules, weekById)
}