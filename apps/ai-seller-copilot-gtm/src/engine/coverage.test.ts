import { describe, expect, test } from 'bun:test'
import {
  assignTier,
  baselineHours,
  buildCoverageMatrix,
  defaultWhatIf,
  recommendCoverage,
  boundsOf,
  simulateWhatIf,
  tierCounts,
} from './coverage'
import { seedAccounts } from './seed'

describe('coverage engine', () => {
  const accounts = seedAccounts()
  const rows = buildCoverageMatrix(accounts)

  test('seeds 400 accounts and assigns every tier', () => {
    expect(accounts).toHaveLength(400)
    const counts = tierCounts(rows)
    expect(counts.strategic).toBeGreaterThan(10)
    expect(counts.growth).toBeGreaterThan(20)
    expect(counts.transactional).toBeGreaterThan(40)
    expect(counts.strategic + counts.growth + counts.transactional).toBe(400)
  })

  test('high potential high conversion account lands in strategic', () => {
    const bounds = boundsOf(accounts)
    const rich = {
      ...accounts[0]!,
      annualPotentialRub: bounds.maxPotential,
      marginPct: 0.36,
      conversionLikelihood: 0.74,
      costToServeRub: bounds.minCost,
    }
    const assignment = recommendCoverage(rich, bounds)
    expect(assignment.tier).toBe('strategic')
    expect(assignment.recommendedChannel).toBe('field')
    expect(assignment.channelMix.field).toBeGreaterThan(assignment.channelMix.digital)
  })

  test('low potential account is transactional and digital', () => {
    const bounds = boundsOf(accounts)
    const small = {
      ...accounts[0]!,
      annualPotentialRub: 900_000,
      marginPct: 0.12,
      conversionLikelihood: 0.18,
      costToServeRub: bounds.maxCost,
    }
    expect(assignTier(0.3, small)).toBe('transactional')
    const assignment = recommendCoverage(small, bounds)
    expect(assignment.tier).toBe('transactional')
    expect(assignment.recommendedChannel).toBe('digital')
  })

  test('reallocating hours changes expected revenue and cost to serve', () => {
    const baseline = simulateWhatIf(rows, {
      hoursByTier: baselineHours(rows),
      digitalSeats: 2,
    })
    const shifted = simulateWhatIf(rows, defaultWhatIf(rows))
    expect(baseline.after.expectedRevenueRub).toBe(baseline.before.expectedRevenueRub)
    expect(shifted.after.expectedRevenueRub).not.toBe(shifted.before.expectedRevenueRub)
    expect(shifted.after.costToServeRub).not.toBe(shifted.before.costToServeRub)
    expect(shifted.after.salesRoi).toBeGreaterThan(0)
  })
})
