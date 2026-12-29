import { cadenceLabel } from './labels'
import type { Account, Channel, CoverageTier } from './schema'

export const HOURLY_SELLER_COST_RUB = 4_800
export const DIGITAL_TOUCH_COST_RUB = 220
export const DEFAULT_SELLER_POOL_HOURS = 2_160

export type ChannelMix = Record<Channel, number>

export type CoverageAssignment = {
  accountId: string
  score: number
  tier: CoverageTier
  recommendedChannel: Channel
  channelMix: ChannelMix
  cadence: string
  recommendedHours: number
}

export type CoverageRow = CoverageAssignment & {
  account: Account
}

export type WhatIfInput = {
  hoursByTier: Record<CoverageTier, number>
  digitalSeats: number
}

export type Economics = {
  costToServeRub: number
  expectedRevenueRub: number
  contributionRub: number
  salesRoi: number
  hoursUsed: number
}

export type WhatIfResult = {
  before: Economics
  after: Economics
  deltaRevenueRub: number
  deltaCostRub: number
  deltaRoi: number
}

const TIER_HOURS: Record<CoverageTier, number> = {
  strategic: 12,
  growth: 4.5,
  transactional: 0.35,
}

const TIER_MIX: Record<CoverageTier, ChannelMix> = {
  strategic: { field: 0.7, inside: 0.22, digital: 0.08 },
  growth: { field: 0.28, inside: 0.52, digital: 0.2 },
  transactional: { field: 0.04, inside: 0.16, digital: 0.8 },
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function normalize(value: number, min: number, max: number): number {
  if (max <= min) return 0
  return clamp01((value - min) / (max - min))
}

export function scoreAccount(account: Account, bounds: {
  minPotential: number
  maxPotential: number
  minCost: number
  maxCost: number
}): number {
  const value = normalize(account.annualPotentialRub, bounds.minPotential, bounds.maxPotential)
  const margin = clamp01(account.marginPct / 0.4)
  const conversion = clamp01(account.conversionLikelihood)
  const cost = 1 - normalize(account.costToServeRub, bounds.minCost, bounds.maxCost)
  return Number((0.35 * value + 0.25 * margin + 0.25 * conversion + 0.15 * cost).toFixed(4))
}

export function assignTier(score: number, account: Account): CoverageTier {
  if (score >= 0.62 && account.annualPotentialRub >= 14_000_000) return 'strategic'
  if (score >= 0.42 && account.annualPotentialRub >= 4_500_000) return 'growth'
  return 'transactional'
}

export function boundsOf(accounts: Account[]) {
  const potentials = accounts.map((account) => account.annualPotentialRub)
  const costs = accounts.map((account) => account.costToServeRub)
  return {
    minPotential: Math.min(...potentials),
    maxPotential: Math.max(...potentials),
    minCost: Math.min(...costs),
    maxCost: Math.max(...costs),
  }
}

export function recommendCoverage(account: Account, bounds: ReturnType<typeof boundsOf>): CoverageAssignment {
  const score = scoreAccount(account, bounds)
  const tier = assignTier(score, account)
  const channelMix = TIER_MIX[tier]
  const recommendedChannel: Channel =
    channelMix.field >= channelMix.inside && channelMix.field >= channelMix.digital
      ? 'field'
      : channelMix.inside >= channelMix.digital
        ? 'inside'
        : 'digital'
  return {
    accountId: account.id,
    score,
    tier,
    recommendedChannel,
    channelMix,
    cadence: cadenceLabel(tier),
    recommendedHours: TIER_HOURS[tier],
  }
}

export function buildCoverageMatrix(accounts: Account[]): CoverageRow[] {
  const bounds = boundsOf(accounts)
  return accounts
    .map((account) => ({
      ...recommendCoverage(account, bounds),
      account,
    }))
    .sort((a, b) => b.score - a.score)
}

export function baselineHours(rows: CoverageRow[]): Record<CoverageTier, number> {
  const hours: Record<CoverageTier, number> = {
    strategic: 0,
    growth: 0,
    transactional: 0,
  }
  for (const row of rows) {
    hours[row.tier] += row.account.sellerHoursMonth
  }
  return {
    strategic: Number(hours.strategic.toFixed(1)),
    growth: Number(hours.growth.toFixed(1)),
    transactional: Number(hours.transactional.toFixed(1)),
  }
}

export function recommendedHours(rows: CoverageRow[]): Record<CoverageTier, number> {
  const hours: Record<CoverageTier, number> = {
    strategic: 0,
    growth: 0,
    transactional: 0,
  }
  for (const row of rows) {
    hours[row.tier] += row.recommendedHours
  }
  return {
    strategic: Number(hours.strategic.toFixed(1)),
    growth: Number(hours.growth.toFixed(1)),
    transactional: Number(hours.transactional.toFixed(1)),
  }
}

function intensity(allocated: number, needed: number): number {
  if (needed <= 0) return 1
  return clamp01(allocated / needed)
}

function economicsFor(
  rows: CoverageRow[],
  hoursByTier: Record<CoverageTier, number>,
  digitalSeats: number,
): Economics {
  const needed = recommendedHours(rows)
  const hoursUsed = hoursByTier.strategic + hoursByTier.growth + hoursByTier.transactional
  let expectedRevenueRub = 0
  let digitalTouches = 0

  for (const row of rows) {
    const cover = intensity(hoursByTier[row.tier], needed[row.tier])
    const digitalBoost = row.tier === 'transactional' ? clamp01(digitalSeats / 8) : 0
    const reach = clamp01(0.32 + 0.5 * cover + 0.18 * digitalBoost)
    expectedRevenueRub +=
      row.account.annualPotentialRub * row.account.conversionLikelihood * row.account.marginPct * reach
    if (row.recommendedChannel === 'digital' || row.tier === 'transactional') {
      digitalTouches += 3
    }
  }

  const sellerCost = hoursUsed * HOURLY_SELLER_COST_RUB
  const digitalCost = digitalTouches * DIGITAL_TOUCH_COST_RUB + digitalSeats * 42_000
  const costToServeRub = sellerCost + digitalCost
  const contributionRub = expectedRevenueRub - costToServeRub
  const salesRoi = costToServeRub === 0 ? 0 : expectedRevenueRub / costToServeRub

  return {
    costToServeRub: Math.round(costToServeRub),
    expectedRevenueRub: Math.round(expectedRevenueRub),
    contributionRub: Math.round(contributionRub),
    salesRoi: Number(salesRoi.toFixed(3)),
    hoursUsed: Number(hoursUsed.toFixed(1)),
  }
}

export function simulateWhatIf(rows: CoverageRow[], input: WhatIfInput): WhatIfResult {
  const before = economicsFor(rows, baselineHours(rows), 2)
  const after = economicsFor(rows, input.hoursByTier, input.digitalSeats)
  return {
    before,
    after,
    deltaRevenueRub: after.expectedRevenueRub - before.expectedRevenueRub,
    deltaCostRub: after.costToServeRub - before.costToServeRub,
    deltaRoi: Number((after.salesRoi - before.salesRoi).toFixed(3)),
  }
}

export function tierCounts(rows: CoverageRow[]): Record<CoverageTier, number> {
  const counts: Record<CoverageTier, number> = {
    strategic: 0,
    growth: 0,
    transactional: 0,
  }
  for (const row of rows) {
    counts[row.tier] += 1
  }
  return counts
}

export function defaultWhatIf(rows: CoverageRow[]): WhatIfInput {
  return {
    hoursByTier: recommendedHours(rows),
    digitalSeats: 6,
  }
}
