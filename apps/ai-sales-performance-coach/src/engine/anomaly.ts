import { differenceInCalendarDays, parseISO } from "date-fns"
import { isOpenStage } from "./dataset"
import {
  accountLookup,
  addDaysIso,
  computeFunnel,
  daysOpenInCurrentStage,
  filterOpportunities,
  productLookup,
  sellerLookup,
} from "./funnel"
import type {
  Anomaly,
  Contribution,
  FunnelFilter,
  Opportunity,
  Segment,
  Workspace,
} from "./types"
import { SEGMENT_LABEL } from "./types"

const STALL_DAYS: Record<string, number> = {
  lead: 18,
  qualified: 26,
  proposal: 34,
  negotiation: 40,
}

function mean(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((a, b) => a + b, 0) / values.length
}

function stdev(values: number[]): number {
  if (values.length < 2) return 0
  const m = mean(values)
  const variance = values.reduce((sum, value) => sum + (value - m) ** 2, 0) / (values.length - 1)
  return Math.sqrt(variance)
}

function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const pos = (sorted.length - 1) * q
  const base = Math.floor(pos)
  const rest = pos - base
  const next = sorted[base + 1]
  return next === undefined ? sorted[base]! : sorted[base]! + rest * (next - sorted[base]!)
}

function contributions(
  opps: Opportunity[],
  keyOf: (opp: Opportunity) => string,
  labelOf: (key: string) => string,
): Contribution[] {
  const counts = new Map<string, number>()
  for (const opp of opps) {
    const key = keyOf(opp)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const total = opps.length || 1
  return [...counts.entries()]
    .map(([key, value]) => ({ key, label: labelOf(key), share: value / total, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)
}

function enrich(workspace: Workspace, opps: Opportunity[]): Pick<Anomaly, "bySeller" | "bySegment" | "byProduct"> {
  const sellers = sellerLookup(workspace)
  const accounts = accountLookup(workspace)
  const products = productLookup(workspace)
  return {
    bySeller: contributions(
      opps,
      (opp) => opp.sellerId,
      (key) => sellers.get(key)?.name ?? key,
    ),
    bySegment: contributions(
      opps,
      (opp) => accounts.get(opp.accountId)?.segment ?? "unknown",
      (key) => SEGMENT_LABEL[key as Segment] ?? key,
    ),
    byProduct: contributions(
      opps,
      (opp) => opp.productId,
      (key) => products.get(key)?.name ?? key,
    ),
  }
}

function severityFromScore(score: number): Anomaly["severity"] {
  if (score >= 3.2) return "high"
  if (score >= 2.2) return "medium"
  return "low"
}

export function seasonalZScores(values: number[], period = 4): { index: number; z: number; expected: number }[] {
  const out: { index: number; z: number; expected: number }[] = []
  for (let i = period; i < values.length; i += 1) {
    const history: number[] = []
    for (let j = i - period; j >= 0; j -= period) history.push(values[j]!)
    const window = values.slice(Math.max(0, i - 12), i)
    const expected = history.length >= 2 ? mean(history) : mean(window)
    const sigma = Math.max(stdev(window), 1e-6)
    out.push({ index: i, z: (values[i]! - expected) / sigma, expected })
  }
  return out
}

export function iqrFlags(values: number[]): { index: number; value: number; low: number; high: number }[] {
  if (values.length < 8) return []
  const q1 = quantile(values, 0.25)
  const q3 = quantile(values, 0.75)
  const iqr = q3 - q1
  const low = q1 - 1.5 * iqr
  const high = q3 + 1.5 * iqr
  return values
    .map((value, index) => ({ index, value, low, high }))
    .filter((item) => item.value < item.low || item.value > item.high)
}

function skippedStages(opp: Opportunity): boolean {
  const seen = new Set(opp.history.map((event) => event.stage))
  if (seen.has("proposal") && !seen.has("qualified") && seen.has("lead")) return true
  if (seen.has("negotiation") && !seen.has("proposal")) return true
  return false
}

export function detectAnomalies(workspace: Workspace, filter: FunnelFilter = {}): Anomaly[] {
  const opps = filterOpportunities(workspace, filter)
  const funnel = computeFunnel(workspace, filter)
  const anomalies: Anomaly[] = []
  const weekly = funnel.weekly
  const scoredWeeks = weekly
    .map((point, index) => ({ point, index }))
    .filter(({ point }) => point.wins + point.losses >= 8)
  const winRates = scoredWeeks.map(({ point }) => point.winRate)
  const discountWeeks = weekly.filter((point) => point.leads >= 6)
  const discounts = discountWeeks.map((point) => point.avgDiscount)

  for (const point of seasonalZScores(winRates)) {
    if (Math.abs(point.z) < 2.1) continue
    const week = scoredWeeks[point.index]!.point
    const weekEnd = addDaysIso(week.weekStart, 6)
    const weekOpps = opps.filter((opp) => opp.closedAt && opp.closedAt >= week.weekStart && opp.closedAt <= weekEnd)
    anomalies.push({
      id: `z-win-${week.weekStart}`,
      kind: "seasonal_z",
      severity: severityFromScore(Math.min(Math.abs(point.z), 6)),
      metric: "winRate",
      title: `Win rate недели ${week.weekStart} отклонился от сезонной базы`,
      detail: `Факт ${(week.winRate * 100).toFixed(1)}%, ожидание ${(point.expected * 100).toFixed(1)}%, z=${point.z.toFixed(2)}.`,
      weekStart: week.weekStart,
      score: Math.min(Math.abs(point.z), 6),
      opportunityIds: weekOpps.slice(0, 12).map((opp) => opp.id),
      ...enrich(workspace, weekOpps),
    })
  }

  for (const flag of iqrFlags(discounts)) {
    const week = discountWeeks[flag.index]!
    if (flag.value <= flag.high || flag.value - flag.high < 0.4) continue
    const weekEnd = addDaysIso(week.weekStart, 6)
    const weekOpps = opps.filter((opp) => opp.createdAt >= week.weekStart && opp.createdAt <= weekEnd)
    anomalies.push({
      id: `iqr-discount-${week.weekStart}`,
      kind: "iqr",
      severity: "medium",
      metric: "avgDiscount",
      title: `Средняя скидка недели ${week.weekStart} выше межквартильного коридора`,
      detail: `Скидка ${flag.value.toFixed(1)}% при верхней границе ${flag.high.toFixed(1)}%.`,
      weekStart: week.weekStart,
      score: (flag.value - flag.high) / Math.max(flag.high - flag.low, 1),
      opportunityIds: weekOpps.slice(0, 12).map((opp) => opp.id),
      ...enrich(workspace, weekOpps.slice(0, 40)),
    })
  }

  const stalled = opps.filter((opp) => {
    if (!isOpenStage(opp.stage)) return false
    return daysOpenInCurrentStage(opp, workspace.asOf) >= (STALL_DAYS[opp.stage] ?? 30)
  })
  if (stalled.length > 0) {
    const top = [...stalled].sort(
      (a, b) => daysOpenInCurrentStage(b, workspace.asOf) - daysOpenInCurrentStage(a, workspace.asOf),
    )
    anomalies.push({
      id: "stalled-open",
      kind: "stalled",
      severity: stalled.length >= 12 ? "high" : "medium",
      metric: "stageAge",
      title: `${stalled.length} открытых сделок стоят дольше нормы стадии`,
      detail: `Самая долгая: ${top[0]!.id}, ${daysOpenInCurrentStage(top[0]!, workspace.asOf)} дн. на стадии.`,
      weekStart: null,
      score: stalled.length / 10,
      opportunityIds: top.slice(0, 16).map((opp) => opp.id),
      ...enrich(workspace, stalled),
    })
  }

  const skipped = opps.filter(skippedStages)
  if (skipped.length > 0) {
    anomalies.push({
      id: "stage-skip",
      kind: "stage_skip",
      severity: skipped.length >= 20 ? "high" : "medium",
      metric: "stagePath",
      title: `${skipped.length} сделок прошли воронку с пропуском стадии`,
      detail: "В истории нет квалификации или КП, хотя следующая стадия уже открыта.",
      weekStart: null,
      score: skipped.length / 8,
      opportunityIds: skipped.slice(0, 16).map((opp) => opp.id),
      ...enrich(workspace, skipped),
    })
  }

  const accounts = accountLookup(workspace)
  const recentCut = workspace.asOf
  const recent = opps.filter(
    (opp) => differenceInCalendarDays(parseISO(recentCut), parseISO(opp.createdAt)) <= 28,
  )
  const prior = opps.filter((opp) => {
    const age = differenceInCalendarDays(parseISO(recentCut), parseISO(opp.createdAt))
    return age > 28 && age <= 84
  })
  const segments: Segment[] = ["construction", "energy", "manufacturing", "logistics"]
  for (const segment of segments) {
    const recentSeg = recent.filter((opp) => accounts.get(opp.accountId)?.segment === segment)
    const priorSeg = prior.filter((opp) => accounts.get(opp.accountId)?.segment === segment)
    if (recentSeg.length < 8 || priorSeg.length < 8) continue
    const recentAvg = mean(recentSeg.map((opp) => opp.discountPct))
    const priorAvg = mean(priorSeg.map((opp) => opp.discountPct))
    const delta = recentAvg - priorAvg
    if (delta < 3.5) continue
    anomalies.push({
      id: `discount-${segment}`,
      kind: "discount_growth",
      severity: delta >= 6 ? "high" : "medium",
      metric: "discountPct",
      title: `Скидка в сегменте «${SEGMENT_LABEL[segment]}» выросла на ${delta.toFixed(1)} п.п.`,
      detail: `Последние 4 недели ${recentAvg.toFixed(1)}% против ${priorAvg.toFixed(1)}% за предыдущие 8 недель.`,
      weekStart: weekly.at(-1)?.weekStart ?? null,
      score: delta,
      opportunityIds: recentSeg
        .slice()
        .sort((a, b) => b.discountPct - a.discountPct)
        .slice(0, 12)
        .map((opp) => opp.id),
      ...enrich(workspace, recentSeg),
    })
  }

  return anomalies.sort((a, b) => b.score - a.score)
}

export function drillDown(workspace: Workspace, anomaly: Anomaly): {
  sellers: Contribution[]
  segments: Contribution[]
  products: Contribution[]
  deals: Opportunity[]
} {
  const deals = anomaly.opportunityIds
    .map((id) => workspace.opportunities.find((opp) => opp.id === id))
    .filter((opp): opp is Opportunity => Boolean(opp))
  return {
    sellers: anomaly.bySeller,
    segments: anomaly.bySegment,
    products: anomaly.byProduct,
    deals,
  }
}
