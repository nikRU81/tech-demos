import {
  addDays,
  differenceInCalendarDays,
  eachWeekOfInterval,
  endOfWeek,
  formatISO,
  parseISO,
  startOfWeek,
} from "date-fns"
import { isOpenStage } from "./dataset"
import {
  FUNNEL_STAGES,
  OPEN_STAGES,
  type Account,
  type FunnelFilter,
  type FunnelSnapshot,
  type Opportunity,
  type Product,
  type Seller,
  type Stage,
  type StageMetric,
  type WeeklyPoint,
  type Workspace,
} from "./types"

function iso(date: Date): string {
  return formatISO(date, { representation: "date" })
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!
}

export function indexById<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]))
}

export function matchesFilter(
  opp: Opportunity,
  filter: FunnelFilter,
  accounts: Map<string, Account>,
): boolean {
  if (filter.sellerId && opp.sellerId !== filter.sellerId) return false
  if (filter.productId && opp.productId !== filter.productId) return false
  if (filter.segment) {
    const account = accounts.get(opp.accountId)
    if (!account || account.segment !== filter.segment) return false
  }
  return true
}

export function reachedStage(opp: Opportunity, stage: Stage): boolean {
  return opp.history.some((event) => event.stage === stage)
}

function daysInStage(opp: Opportunity, stage: Stage, asOf: string): number | null {
  const event = opp.history.find((item) => item.stage === stage)
  if (!event) return null
  const end = event.leftAt ?? asOf
  return Math.max(0, differenceInCalendarDays(parseISO(end), parseISO(event.enteredAt)))
}

function nextStage(stage: Stage): Stage | null {
  const index = FUNNEL_STAGES.indexOf(stage)
  if (index < 0 || index === FUNNEL_STAGES.length - 1) return null
  return FUNNEL_STAGES[index + 1]!
}

function convertedFrom(opp: Opportunity, stage: Stage): boolean {
  if (stage === "won") return opp.stage === "won"
  const nxt = nextStage(stage)
  if (!nxt) return false
  return reachedStage(opp, nxt) || opp.stage === "won"
}

export function filterOpportunities(workspace: Workspace, filter: FunnelFilter = {}): Opportunity[] {
  const accounts = indexById(workspace.accounts)
  return workspace.opportunities.filter((opp) => matchesFilter(opp, filter, accounts))
}

export function quotaFor(workspace: Workspace, filter: FunnelFilter): number {
  if (filter.sellerId) {
    return workspace.sellers.find((seller) => seller.id === filter.sellerId)?.quotaRub ?? 0
  }
  return workspace.sellers.reduce((sum, seller) => sum + seller.quotaRub, 0)
}

export function weeklySeries(opps: Opportunity[], asOf: string): WeeklyPoint[] {
  const start = startOfWeek(parseISO(opps.reduce((min, opp) => (opp.createdAt < min ? opp.createdAt : min), asOf)), {
    weekStartsOn: 1,
  })
  const end = parseISO(asOf)
  const weeks = eachWeekOfInterval({ start, end }, { weekStartsOn: 1 })
  return weeks.map((week) => {
    const weekStart = iso(week)
    const weekEnd = iso(endOfWeek(week, { weekStartsOn: 1 }))
    const created = opps.filter((opp) => opp.createdAt >= weekStart && opp.createdAt <= weekEnd)
    const closed = opps.filter((opp) => opp.closedAt && opp.closedAt >= weekStart && opp.closedAt <= weekEnd)
    const wins = closed.filter((opp) => opp.stage === "won")
    const losses = closed.filter((opp) => opp.stage === "lost")
    const discounts = created.map((opp) => opp.discountPct)
    const pipelineRub = opps
      .filter((opp) => opp.createdAt <= weekEnd && isOpenStage(opp.stage))
      .reduce((sum, opp) => sum + opp.amountRub, 0)
    return {
      weekStart,
      leads: created.length,
      wins: wins.length,
      losses: losses.length,
      winRate: closed.length === 0 ? 0 : wins.length / closed.length,
      avgDiscount: discounts.length === 0 ? 0 : discounts.reduce((a, b) => a + b, 0) / discounts.length,
      pipelineRub,
      bookedRub: wins.reduce((sum, opp) => sum + opp.amountRub, 0),
    }
  })
}

export function computeFunnel(workspace: Workspace, filter: FunnelFilter = {}): FunnelSnapshot {
  const opps = filterOpportunities(workspace, filter)
  const asOf = workspace.asOf
  const won = opps.filter((opp) => opp.stage === "won")
  const lost = opps.filter((opp) => opp.stage === "lost")
  const open = opps.filter((opp) => isOpenStage(opp.stage))
  const closed = won.length + lost.length
  const stages: StageMetric[] = OPEN_STAGES.map((stage) => {
    const entered = opps.filter((opp) => reachedStage(opp, stage)).length
    const converted = opps.filter((opp) => reachedStage(opp, stage) && convertedFrom(opp, stage)).length
    const durations = opps
      .map((opp) => daysInStage(opp, stage, asOf))
      .filter((value): value is number => value !== null)
    return {
      stage,
      entered,
      converted,
      conversion: entered === 0 ? 0 : converted / entered,
      medianDays: median(durations),
    }
  })
  const pipelineRub = open.reduce((sum, opp) => sum + opp.amountRub, 0)
  const quotaRub = quotaFor(workspace, filter)
  const yearStart = `${asOf.slice(0, 4)}-01-01`
  const actualRub = won
    .filter((opp) => (opp.closedAt ?? "") >= yearStart)
    .reduce((sum, opp) => sum + opp.amountRub, 0)
  const forecastRub =
    actualRub + open.reduce((sum, opp) => sum + opp.forecastRub, 0)
  const bookedPlusForecast = actualRub + open.reduce((sum, opp) => sum + opp.forecastRub, 0)
  return {
    asOf,
    filter,
    opportunityCount: opps.length,
    openCount: open.length,
    wonCount: won.length,
    lostCount: lost.length,
    winRate: closed === 0 ? 0 : won.length / closed,
    avgDealRub: won.length === 0 ? 0 : won.reduce((sum, opp) => sum + opp.amountRub, 0) / won.length,
    pipelineRub,
    quotaRub,
    coverage: quotaRub === 0 ? 0 : pipelineRub / quotaRub,
    forecastRub,
    actualRub,
    forecastAccuracy: bookedPlusForecast === 0 ? 0 : actualRub / bookedPlusForecast,
    stages,
    weekly: weeklySeries(opps, asOf),
  }
}

export function sellerLookup(workspace: Workspace): Map<string, Seller> {
  return indexById(workspace.sellers)
}

export function productLookup(workspace: Workspace): Map<string, Product> {
  return indexById(workspace.products)
}

export function accountLookup(workspace: Workspace): Map<string, Account> {
  return indexById(workspace.accounts)
}

export function daysOpenInCurrentStage(opp: Opportunity, asOf: string): number {
  const event = [...opp.history].reverse().find((item) => item.leftAt === null) ?? opp.history.at(-1)
  if (!event) return 0
  return Math.max(0, differenceInCalendarDays(parseISO(asOf), parseISO(event.enteredAt)))
}

export function weekStartOf(isoDate: string): string {
  return iso(startOfWeek(parseISO(isoDate), { weekStartsOn: 1 }))
}

export function addDaysIso(isoDate: string, days: number): string {
  return iso(addDays(parseISO(isoDate), days))
}
