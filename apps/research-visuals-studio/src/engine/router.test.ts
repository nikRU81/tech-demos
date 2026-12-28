import { describe, expect, it } from 'vitest'
import { PRESET_BRIEFS } from '../data/presets.ts'
import { routeBrief } from './router.ts'

describe('routeBrief', () => {
  it('routes a spec matrix brief to a native table', () => {
    const result = routeBrief(PRESET_BRIEFS['native-table'])
    expect(result.family).toBe('native-table')
    expect(result.reason.length).toBeGreaterThan(20)
  })

  it('routes a chemistry comparison to small multiples', () => {
    const result = routeBrief(PRESET_BRIEFS['svg-small-multiples'])
    expect(result.family).toBe('svg-small-multiples')
  })

  it('routes a layered device brief to a hardware cutaway', () => {
    const result = routeBrief(PRESET_BRIEFS['hardware-cutaway'])
    expect(result.family).toBe('hardware-cutaway')
  })

  it('routes a latency pipeline brief to an architecture flow', () => {
    const result = routeBrief(PRESET_BRIEFS['architecture-flow'])
    expect(result.family).toBe('architecture-flow')
  })

  it('skips visuals when the brief asks for prose only', () => {
    const result = routeBrief(PRESET_BRIEFS['skip-prose-only'])
    expect(result.family).toBe('skip-prose-only')
  })
})
