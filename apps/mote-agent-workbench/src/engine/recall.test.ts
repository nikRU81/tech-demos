import { describe, expect, test } from 'vitest'
import { seedHome } from './homeFs.ts'
import { recall } from './recall.ts'

describe('recall', () => {
  test('finds billing signature lines with file head and line numbers', () => {
    const home = seedHome()
    const result = recall(home, 'billing signature canary')
    expect(result.hits.length).toBeGreaterThan(0)
    expect(result.rendered).toMatch(/skills\/billing-webhooks/)
    expect(result.rendered).toMatch(/\[skills\/billing-webhooks\/[^:]+:\d+\]/)
    expect(result.tokens).toBeGreaterThan(0)
    expect(result.hits[0]?.windows[0]?.startLine).toBeGreaterThan(0)
  })

  test('does not search SOUL.md or calendar files', () => {
    const home = seedHome()
    home.write('SOUL.md', 'zzsoulonlytoken Harbor Relay')
    home.write('calendar/secret-word.md', 'zzcalendaronlytoken\n')
    const soul = recall(home, 'zzsoulonlytoken')
    const calendar = recall(home, 'zzcalendaronlytoken')
    expect(soul.rendered).toBe('nothing found')
    expect(calendar.rendered).toBe('nothing found')
  })

  test('attaches the skill entry when a part matches', () => {
    const home = seedHome()
    const result = recall(home, 'HMAC whitespace verifier')
    expect(result.rendered).toContain('skills/billing-webhooks/SKILL.md (the entry of this skill)')
  })

  test('caps a huge result at output_cap', () => {
    const home = seedHome()
    home.write('skills/incident-runbook/wide.md', `${'checkout 5xx incident '.repeat(800)}\n`)
    const result = recall(home, 'checkout 5xx incident', 5, 1200)
    expect(result.chars).toBeLessThanOrEqual(8000 + 80)
  })
})
