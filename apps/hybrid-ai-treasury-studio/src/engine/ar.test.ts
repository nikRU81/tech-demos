import { describe, expect, test } from "bun:test"
import { createInitialSession, sessionReducer } from "../state/session"
import { agingTotals, matchPartialPayment, portfolioBalance } from "./ar"
import { buildForecast } from "./cashflow"

describe("дебиторка и связь с прогнозом", () => {
  test("бакеты просрочки покрывают портфель", () => {
    const session = createInitialSession()
    expect(session.debtors.length).toBeGreaterThanOrEqual(12)
    const totals = agingTotals(session.debtors)
    const sum = Object.values(totals).reduce((acc, value) => acc + value, 0)
    expect(sum).toBe(portfolioBalance(session.debtors))
    expect(totals.d90_plus).toBeGreaterThan(0)
    expect(totals.current).toBeGreaterThan(0)
  })

  test("частичная оплата с грязным назначением разносится FIFO", () => {
    const session = createInitialSession()
    const payment = session.incomingPayments.find((item) => item.id === "pay-01")!
    const debtor = session.debtors.find((item) => item.id === payment.debtorId)!
    const match = matchPartialPayment(payment, debtor, "fifo")
    expect(match.dirtyPurpose).toBe(true)
    expect(match.allocations.length).toBeGreaterThan(0)
    expect(match.allocations[0]?.allocatedRub).toBe(400_000)
  })

  test("разнесение оплаты зачисляет деньги и не проводится повторно", () => {
    const session = createInitialSession()
    const beforeCash = session.openingCashRub
    const beforeAr = portfolioBalance(session.debtors)
    const matched = sessionReducer(session, { type: "match_payment", strategy: "fifo" })
    expect(matched.openingCashRub).toBe(beforeCash + 400_000)
    expect(portfolioBalance(matched.debtors)).toBe(beforeAr - 400_000)
    expect(matched.matchedPaymentIds).toContain("pay-01")
    const again = sessionReducer(matched, { type: "match_payment", strategy: "fifo" })
    expect(again.openingCashRub).toBe(matched.openingCashRub)
    expect(portfolioBalance(again.debtors)).toBe(portfolioBalance(matched.debtors))
    const beforeForecast = buildForecast(session)
    const afterForecast = buildForecast(matched)
    expect(afterForecast.weeks[0]?.openingRub).toBeGreaterThan(beforeForecast.weeks[0]?.openingRub ?? 0)
  })

  test("ускорение сбора ДЗ меняет поступления 13-недельного прогноза", () => {
    const session = createInitialSession()
    const before = buildForecast(session)
    const next = sessionReducer(session, { type: "boost_collection", debtorId: "d07" })
    const after = buildForecast(next)
    const beforeIn = before.weeks.reduce((sum, week) => sum + week.inflowRub, 0)
    const afterIn = after.weeks.reduce((sum, week) => sum + week.inflowRub, 0)
    expect(afterIn).toBeGreaterThanOrEqual(beforeIn)
    expect(after.weeks).toHaveLength(13)
  })
})
