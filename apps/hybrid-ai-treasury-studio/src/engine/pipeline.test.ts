import { describe, expect, test } from "bun:test"
import { createInitialSession, sessionReducer } from "../state/session"
import { sessionMetrics } from "./hitl"
import { runPipeline } from "./pipeline"

describe("маршрутизация платежей и обучение правил", () => {
  test("грязное назначение уходит контролёру, чистое проводится автоматически", () => {
    const session = createInitialSession()
    const dirty = session.invoices.find((item) => item.id === "inv-08")
    const clean = session.invoices.find((item) => item.id === "inv-01")
    expect(dirty?.status).toBe("purpose_error")
    expect(clean?.status).toBe("auto_posted")
    const trace = runPipeline(session, dirty!)
    expect(trace.mask.masked).not.toContain(session.counterparties.find((item) => item.id === dirty!.counterpartyId)!.inn)
    expect(trace.route).toBe("purpose_error")
  })

  test("лимит ЦФО и KYC блокируют платёж", () => {
    const session = createInitialSession()
    expect(session.invoices.find((item) => item.id === "inv-09")?.status).toBe("blocked_limit")
    expect(session.invoices.find((item) => item.id === "inv-10")?.status).toBe("blocked_kyc")
  })

  test("исправление и правило поднимают STP и снимают эскалацию", () => {
    const session = createInitialSession()
    const before = sessionMetrics(session)
    const next = sessionReducer(session, { type: "retrain", invoiceId: "inv-08" })
    const after = sessionMetrics(next)
    expect(next.rules.length).toBeGreaterThan(session.rules.length)
    expect(next.invoices.find((item) => item.id === "inv-08")?.status).not.toBe("purpose_error")
    expect(after.stpPct).toBeGreaterThanOrEqual(before.stpPct)
    expect(next.audit[0]?.message).toContain("Правило добавлено")
  })

  test("порог confidence меняет долю автопроведения", () => {
    const session = createInitialSession()
    const strict = sessionReducer(session, {
      type: "set_guardrails",
      guardrails: { minConfidence: 0.98 },
    })
    expect(sessionMetrics(strict).autoPosted).toBeLessThanOrEqual(sessionMetrics(session).autoPosted)
  })
})
