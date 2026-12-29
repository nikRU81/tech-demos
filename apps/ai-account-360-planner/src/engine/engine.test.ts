import { describe, expect, test } from "bun:test"
import { generateCatalog, SHOWCASE_ACCOUNT_ID } from "./dataset"
import { findCrossSell, coPurchaseLift } from "./crossSell"
import { detectChurn } from "./churn"
import { buildAccount360, listAccountHealth } from "./account360"
import { extractMeetingFields, SAMPLE_MEETING_TRANSCRIPT } from "./meetingExtract"
import { runAccountAgent, applyHitl } from "./agent"
import { createSession, decideAction, runAgentForSelected, startCapture, approveCapture } from "./session"
import { createIntelIndex, searchIntelBm25 } from "./retrieval"
import { CatalogSchema } from "./schemas"

const catalog = generateCatalog()

describe("catalog", () => {
  test("parses and holds about sixty fictional accounts", () => {
    const parsed = CatalogSchema.parse(catalog)
    expect(parsed.accounts.length).toBe(60)
    expect(parsed.products.length).toBeGreaterThan(10)
    expect(parsed.orders.length).toBeGreaterThan(1000)
  })
})

describe("cross-sell", () => {
  test("recommends pump seals for the showcase construction account", () => {
    const hits = findCrossSell(catalog, SHOWCASE_ACCOUNT_ID)
    expect(hits.some((hit) => hit.productId === "p-seal")).toBe(true)
    const seals = hits.find((hit) => hit.productId === "p-seal")
    expect(seals?.confidence).toBeGreaterThan(0.35)
    expect(seals?.lift).toBeGreaterThanOrEqual(1)
    expect(seals?.expectedMarginRub).toBeGreaterThan(0)
  })

  test("lift of pumps and seals is above independence", () => {
    expect(coPurchaseLift(catalog, "p-pump", "p-seal")).toBeGreaterThan(1)
  })
})

describe("churn", () => {
  test("flags volume drop and win-back on the showcase account", () => {
    const signals = detectChurn(catalog, SHOWCASE_ACCOUNT_ID)
    expect(signals.some((signal) => signal.kind === "volume_drop")).toBe(true)
    expect(signals.some((signal) => signal.flagWinBack)).toBe(true)
  })
})

describe("account 360", () => {
  test("builds health, series and price position", () => {
    const view = buildAccount360(catalog, SHOWCASE_ACCOUNT_ID)
    expect(view.series).toHaveLength(24)
    expect(view.healthScore).toBeGreaterThan(0)
    expect(view.timeline.length).toBeGreaterThan(0)
    expect(view.prices.length).toBeGreaterThan(0)
    expect(listAccountHealth(catalog)).toHaveLength(60)
  })
})

describe("meeting extract", () => {
  test("pulls competitor, needs, objection, commitment date and next step", () => {
    const extracted = extractMeetingFields(SAMPLE_MEETING_TRANSCRIPT, catalog)
    expect(extracted.competitors).toContain("ПромАрсенал")
    expect(extracted.productNeeds.some((name) => name.includes("уплотнен") || name.includes("ЦНС-180") || name.includes("ТО"))).toBe(true)
    expect(extracted.objections.length).toBeGreaterThan(0)
    expect(extracted.commitments.some((item) => item.dueDate === "2026-12-22")).toBe(true)
    expect(extracted.nextSteps.length).toBeGreaterThan(0)
    expect(extracted.citations.length).toBeGreaterThan(0)
  })
})

describe("retrieval", () => {
  test("BM25 finds the investment note for the showcase account", () => {
    const index = createIntelIndex(catalog.intel)
    const hits = searchIntelBm25(index, "модернизацию насосных узлов", SHOWCASE_ACCOUNT_ID)
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0]?.accountId).toBe(SHOWCASE_ACCOUNT_ID)
  })
})

describe("agent pipeline", () => {
  test("runs plan, tools, observation, decision and waits for a human", () => {
    const run = runAccountAgent(catalog, SHOWCASE_ACCOUNT_ID)
    expect(run.phase).toBe("awaiting_hitl")
    expect(run.steps.map((step) => step.kind)).toEqual([
      "plan",
      "tool",
      "tool",
      "tool",
      "tool",
      "observation",
      "decision",
      "hitl",
    ])
    expect(run.actions.length).toBeGreaterThan(0)
    expect(run.brief?.citations.length).toBeGreaterThan(0)
    const first = run.actions[0]
    if (!first) throw new Error("missing action")
    const approved = applyHitl(run, first.id, "approved")
    expect(approved.actions[0]?.status).toBe("approved")
  })

  test("approving an action writes the account plan", () => {
    let session = createSession(catalog)
    session = runAgentForSelected(session)
    const action = session.runs[session.selectedAccountId]?.actions[0]
    if (!action) throw new Error("missing action")
    session = decideAction(session, action.id, "approved")
    expect(session.plans.some((plan) => plan.text === action.title)).toBe(true)
  })

  test("approving a meeting capture updates the plan", () => {
    let session = createSession(catalog)
    session = startCapture(session, SAMPLE_MEETING_TRANSCRIPT, "sample")
    expect(session.capture?.phase).toBe("reviewing")
    session = approveCapture(session)
    expect(session.capture?.phase).toBe("approved")
    expect(session.plans.some((plan) => plan.source === "meeting")).toBe(true)
  })
})
