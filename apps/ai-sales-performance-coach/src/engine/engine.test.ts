import { describe, expect, test } from "bun:test"
import { decideRecommendation, runPerformanceAgent } from "./agent"
import { detectAnomalies, iqrFlags, seasonalZScores } from "./anomaly"
import { getNode, getScenario, matchIntentBm25, scoreReply } from "./coachRubric"
import { generateWorkspace } from "./dataset"
import { buildDigest } from "./digest"
import { computeFunnel } from "./funnel"
import { searchOpportunities } from "./retrieval"

describe("workspace", () => {
  test("same seed rebuilds the same CRM slice", () => {
    const a = generateWorkspace(20261222)
    const b = generateWorkspace(20261222)
    expect(a.sellers).toHaveLength(10)
    expect(a.opportunities.length).toBeGreaterThanOrEqual(1400)
    expect(a.opportunities[0]?.id).toBe(b.opportunities[0]?.id)
    expect(a.opportunities[42]?.amountRub).toBe(b.opportunities[42]?.amountRub)
    expect(a.opportunities.at(-1)?.stage).toBe(b.opportunities.at(-1)?.stage)
  })
})

describe("funnel", () => {
  test("computes conversion, coverage and weekly series", () => {
    const workspace = generateWorkspace()
    const funnel = computeFunnel(workspace)
    expect(funnel.stages).toHaveLength(4)
    expect(funnel.winRate).toBeGreaterThan(0.15)
    expect(funnel.winRate).toBeLessThan(0.85)
    expect(funnel.coverage).toBeGreaterThan(0)
    expect(funnel.weekly.length).toBeGreaterThan(40)
    expect(funnel.avgDealRub).toBeGreaterThan(100_000)
  })

  test("seller filter shrinks the slice", () => {
    const workspace = generateWorkspace()
    const all = computeFunnel(workspace)
    const one = computeFunnel(workspace, { sellerId: "s07" })
    expect(one.opportunityCount).toBeLessThan(all.opportunityCount)
    expect(one.quotaRub).toBe(workspace.sellers.find((seller) => seller.id === "s07")!.quotaRub)
  })
})

describe("anomaly", () => {
  test("seasonal z-score flags a planted spike", () => {
    const series = [0.4, 0.41, 0.39, 0.42, 0.4, 0.38, 0.41, 0.4, 0.39, 0.4, 0.41, 0.12]
    const flags = seasonalZScores(series).filter((item) => Math.abs(item.z) > 2)
    expect(flags.some((item) => item.index === 11)).toBe(true)
  })

  test("IQR flags a high discount week", () => {
    const series = [8, 8.2, 7.9, 8.1, 8.0, 7.8, 8.3, 8.1, 8.0, 18]
    expect(iqrFlags(series).some((item) => item.index === 9)).toBe(true)
  })

  test("detects stalled deals, skipped stages and energy discount growth", () => {
    const workspace = generateWorkspace()
    const anomalies = detectAnomalies(workspace)
    expect(anomalies.some((item) => item.kind === "stalled")).toBe(true)
    expect(anomalies.some((item) => item.kind === "stage_skip")).toBe(true)
    expect(anomalies.some((item) => item.kind === "discount_growth" && item.id === "discount-energy")).toBe(true)
    const stalled = anomalies.find((item) => item.kind === "stalled")
    expect(stalled?.bySeller[0]?.key).toBe("s07")
    for (const item of anomalies) {
      expect(item.score).toBeLessThan(20)
      expect(item.detail.includes("90909")).toBe(false)
    }
  })
})

describe("digest and agent", () => {
  test("digest cites CRM records and agent waits for a human gate", () => {
    const workspace = generateWorkspace()
    const digest = buildDigest(workspace)
    expect(digest.actions.length).toBeGreaterThan(0)
    expect(digest.actions[0]?.citations.length).toBeGreaterThan(0)
    const run = runPerformanceAgent(workspace)
    expect(run.steps.some((step) => step.kind === "plan")).toBe(true)
    expect(run.steps.some((step) => step.kind === "tool")).toBe(true)
    expect(run.steps.some((step) => step.kind === "observation")).toBe(true)
    expect(run.steps.some((step) => step.kind === "decision")).toBe(true)
    expect(run.status).toBe("awaiting_approval")
    const first = run.recommendations[0]!
    const approved = decideRecommendation(run, first.id, "approved")
    expect(approved.recommendations.find((item) => item.id === first.id)?.status).toBe("approved")
  })
})

describe("coach", () => {
  test("strong reply outscores a concession and maps to the discovery intent", () => {
    const scenario = getScenario("discount")
    const node = getNode(scenario, "d1")
    const strong = "С чем сравниваете прошлогоднюю цену и какой объём простоя линии вы закладываете?"
    const weak = "Хорошо дадим 15 процентов лишь бы закрыть сделку"
    const strongMatch = matchIntentBm25(node, strong)
    const weakMatch = matchIntentBm25(node, weak)
    expect(strongMatch.intentId).toBe("d1-discover")
    expect(weakMatch.intentId).toBe("d1-concede")
    expect(scoreReply(strong, strongMatch).total).toBeGreaterThan(scoreReply(weak, weakMatch).total)
  })
})

describe("retrieval", () => {
  test("finds an opportunity by id", () => {
    const workspace = generateWorkspace()
    const hits = searchOpportunities(workspace, "OPP-0007")
    expect(hits.some((hit) => hit.id === "OPP-0007")).toBe(true)
  })
})
