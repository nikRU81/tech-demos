import { describe, expect, test } from 'bun:test'
import { historicalCases, runReplay } from './replay'
import { SHADOW_CLOSES } from './shadow'

describe('historical replay gate', () => {
  test('one hundred historical cases pass with the live rule table', () => {
    expect(historicalCases()).toHaveLength(100)
    const report = runReplay({ brokenRule: false })
    expect(report.total).toBe(100)
    expect(report.passed).toBe(100)
    expect(report.failed).toBe(0)
    expect(report.gateOpen).toBe(true)
  })

  test('broken amendment rule fails historical cases and blocks deployment', () => {
    const report = runReplay({ brokenRule: true })
    expect(report.failed).toBeGreaterThan(0)
    expect(report.gateOpen).toBe(false)
    expect(report.results.some((item) => !item.passed && item.case.requiresAmendment)).toBe(true)
  })

  test('shadow closes drop unexplained variance to zero by December', () => {
    expect(SHADOW_CLOSES).toHaveLength(4)
    expect(SHADOW_CLOSES[0]?.unexplainedKopecks).toBeGreaterThan(0)
    expect(SHADOW_CLOSES[3]?.unexplainedKopecks).toBe(0)
  })
})
