import { describe, expect, test } from 'vitest'
import { AgentSession } from './loop.ts'
import { seedHome } from './homeFs.ts'

describe('loop', () => {
  test('incident scenario uses only mote tools and recall', () => {
    const session = new AgentSession()
    const turn = session.runScenario('incident-recall')
    expect(turn.toolCalls.every((call) => ['bash', 'read', 'edit', 'mcp'].includes(call.name))).toBe(true)
    expect(turn.toolCalls[0]?.output).toMatch(/incident|checkout|5xx/i)
    expect(turn.answer).toContain('SEV2')
  })

  test('second turn keeps the prompt prefix cached after a user switch', () => {
    const session = new AgentSession()
    session.runScenario('incident-recall')
    const second = session.runScenario('user-switch-cache')
    expect(second.cacheHit).toBe(true)
    expect(second.prompt).toContain('oren')
  })

  test('mcp output masks the status page key', () => {
    const session = new AgentSession()
    const turn = session.runScenario('secret-mcp')
    const status = turn.toolCalls.find((call) => call.name === 'mcp' && String(call.input.tool) === 'get_status')
    expect(status?.masked).toBe(true)
    expect(status?.output).toContain('$STATUS_API_KEY')
    expect(status?.output).not.toContain('st_live_harbor_91aa22')
  })

  test('eight tool calls trigger look-back that edits BODY and splits a skill, leaving SOUL untouched', () => {
    const session = new AgentSession()
    const soul = session.home.read('SOUL.md')
    const turn = session.runScenario('lookback-learn')
    expect(turn.toolCalls.length).toBeGreaterThanOrEqual(8)
    expect(turn.lookBack?.triggered).toBe(true)
    expect(turn.lookBack?.soulUntouched).toBe(true)
    expect(session.home.read('SOUL.md')).toBe(soul)
    expect(session.home.read('BODY.md')).toContain('Billing webhook verifier must hash the raw body')
    expect(session.home.exists('skills/billing-webhooks/raw-body.md')).toBe(true)
    expect(session.home.read('skills/billing-webhooks/SKILL.md')).toContain('raw-body.md')
  })

  test('learn_after 0 never looks back', () => {
    const session = new AgentSession(seedHome(), { learn_after: 0 })
    const turn = session.runScenario('lookback-learn')
    expect(turn.lookBack).toBeNull()
  })
})
