import { describe, expect, test } from 'bun:test'
import { FrameBudget } from '../src/game/frameBudget'
import { Session } from '../src/game/session'
import { summarizeFrames } from '../src/kit/performance'

describe('TV rendering during a flight', () => {
  test('alternating slow pad and fast orbital scenes never reallocates the drawing buffer', () => {
    const session = new Session()
    session.id = 'starship'
    session.view = 'chase'
    const budget = new FrameBudget()
    const before = budget.width
    const widths = new Set([before])
    for (const [count, ms] of [
      [120, 80],
      [640, 16.7],
      [90, 120],
    ]) {
      for (let i = 0; i < count; i++) {
        budget.sample(session, ms)
        widths.add(budget.width)
      }
    }
    expect(before).toBeGreaterThan(0)
    expect([...widths]).toEqual([before])
  })

  test('a four second stall is visible even if most frames are fast', () => {
    const stats = summarizeFrames([...Array(99).fill(16), 4310])
    expect(stats.elapsedMs).toBe(5894)
    expect(stats.worstMs).toBe(4310)
    expect(stats.p95Ms).toBe(16)
  })
  test('a long first frame waits for the two samples required by both renderers', () => {
    const budget = new FrameBudget()
    const session = new Session()
    expect(budget.sample(session, 4600)).toBeUndefined()
    expect(budget.sample(session, 80)?.worstMs).toBe(4600)
  })
})
