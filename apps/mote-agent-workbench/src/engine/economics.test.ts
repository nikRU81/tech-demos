import { describe, expect, test } from 'vitest'
import { compareEconomics, listedSkillsBenchmark, skillListTokens } from './economics.ts'

describe('economics', () => {
  test('734 listed skills cost 9243 tokens while mote stays near 1000 plus body', () => {
    expect(listedSkillsBenchmark()).toEqual({ skills: 734, tokens: 9243 })
    expect(skillListTokens(734)).toBe(9243)
    const report = compareEconomics({
      skills: 734,
      mcpServers: 4,
      mcpToolsPerServer: 12,
      turns: 12,
      bodyInPrompt: 4000,
      learnAfter: 8,
      cacheHitRate: 0.9,
      provider: 'anthropic',
    })
    expect(report.moteFixedTokens).toBeLessThan(2500)
    expect(report.classicFixedTokens).toBeGreaterThan(9000)
    expect(report.classicSessionUsd).toBeGreaterThan(report.moteSessionUsd)
    expect(report.series).toHaveLength(12)
  })

  test('more MCP tools raise classic cost faster than mote lazy schemas', () => {
    const lazy = compareEconomics({
      skills: 18,
      mcpServers: 2,
      mcpToolsPerServer: 4,
      turns: 4,
      bodyInPrompt: 4000,
      learnAfter: 8,
      cacheHitRate: 1,
      provider: 'anthropic',
    })
    const eager = compareEconomics({
      skills: 18,
      mcpServers: 2,
      mcpToolsPerServer: 20,
      turns: 4,
      bodyInPrompt: 4000,
      learnAfter: 8,
      cacheHitRate: 1,
      provider: 'anthropic',
    })
    expect(eager.classicMcpTokens).toBeGreaterThan(lazy.classicMcpTokens)
    expect(eager.moteMcpTokens).toBe(lazy.moteMcpTokens)
  })
})
