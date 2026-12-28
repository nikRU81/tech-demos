import type {
  CashForecast,
  CashWeek,
  InvoiceCase,
  OvernightPlacement,
  TreasurySession,
} from "../domain/types"
import { expectedCollectionsByWeek } from "./ar"

const WEEK_START = new Date("2026-12-28T00:00:00Z")

function weekLabel(index: number): { label: string; startDate: string } {
  const start = new Date(WEEK_START)
  start.setUTCDate(start.getUTCDate() + index * 7)
  const startDate = start.toISOString().slice(0, 10)
  return { label: `Н${index + 1}`, startDate }
}

function scheduledOutflows(invoices: InvoiceCase[]): number[] {
  const weeks = Array.from({ length: 13 }, () => 0)
  for (const invoice of invoices) {
    if (invoice.status === "auto_posted" || invoice.status === "approved") {
      const week = Math.min(12, Math.max(0, invoice.weekIndex))
      weeks[week] += invoice.amountRub
    }
  }
  weeks[1] += 4_800_000
  weeks[3] += 4_800_000
  weeks[5] += 4_800_000
  weeks[7] += 4_800_000
  weeks[2] += 2_150_000
  weeks[6] += 2_150_000
  weeks[4] += 1_280_000
  return weeks
}

export function overnightYield(amountRub: number, rateAnnual: number, days = 1): number {
  return Math.round(amountRub * rateAnnual * (days / 365))
}

export function buildForecast(session: TreasurySession): CashForecast {
  const inflows = expectedCollectionsByWeek(session.debtors)
  const outflows = scheduledOutflows(session.invoices)
  const placed = session.placements.reduce((sum, item) => sum + item.amountRub, 0)
  const accrued = session.placements.reduce((sum, item) => sum + item.yieldRub, 0)
  let opening = session.openingCashRub - placed + accrued
  const weeks: CashWeek[] = []

  for (let index = 0; index < 13; index += 1) {
    const inflowRub = inflows[index] ?? 0
    const outflowRub = outflows[index] ?? 0
    const closingRub = opening + inflowRub - outflowRub
    const meta = weekLabel(index)
    weeks.push({
      index,
      label: meta.label,
      startDate: meta.startDate,
      openingRub: opening,
      inflowRub,
      outflowRub,
      closingRub,
      cashGap: closingRub < session.minBufferRub,
      freeLiquidityRub: Math.max(0, closingRub - session.minBufferRub),
    })
    opening = closingRub
  }

  const minClosingRub = Math.min(...weeks.map((week) => week.closingRub))
  const firstGap = weeks.find((week) => week.cashGap)
  const freeLiquidityRub = Math.max(0, minClosingRub - session.minBufferRub)
  return {
    weeks,
    minClosingRub,
    firstGapWeek: firstGap ? firstGap.index : null,
    freeLiquidityRub,
    overnightYieldRub: overnightYield(freeLiquidityRub, session.overnightRate),
  }
}

export function placeOvernight(session: TreasurySession): OvernightPlacement | null {
  const forecast = buildForecast(session)
  if (forecast.freeLiquidityRub <= 0) return null
  return {
    id: `on-${session.placements.length + 1}`,
    amountRub: forecast.freeLiquidityRub,
    rateAnnual: session.overnightRate,
    yieldRub: overnightYield(forecast.freeLiquidityRub, session.overnightRate),
  }
}
