import { describe, expect, test } from 'bun:test'
import { applyHitl, applyNurtureHitl, runCopilotAgent, runCoverageAgent, runNurtureAgent } from './agent'
import { createClock } from './nurture'
import { seedAccounts, seedOpportunities } from './seed'

describe('agent pipeline', () => {
  const accounts = seedAccounts()
  const opportunities = seedOpportunities(accounts)

  test('coverage run records plan, tool, observation, decision and HITL', () => {
    const { run, rows } = runCoverageAgent(accounts)
    expect(rows).toHaveLength(400)
    expect(run.steps.map((step) => step.kind)).toEqual([
      'plan',
      'tool',
      'observation',
      'decision',
      'hitl',
    ])
    expect(run.gate?.status).toBe('pending')
    const approved = applyHitl(run, 'approved')
    expect(approved.gate?.status).toBe('approved')
  })

  test('copilot run cites facts and waits for outreach approval', () => {
    const opportunity = opportunities[0]!
    const account = accounts.find((item) => item.id === opportunity.accountId)!
    const run = runCopilotAgent(account, opportunity)
    expect(run.brief?.citations.length).toBeGreaterThan(0)
    expect(run.gate?.status).toBe('pending')
    expect(run.steps.some((step) => step.kind === 'tool')).toBe(true)
  })

  test('nurture agent does not send until HITL approval', () => {
    const account = accounts.find((item) => item.annualPotentialRub < 4_000_000)!
    const clock = createClock()
    const { run, conversation } = runNurtureAgent(account, clock)
    expect(conversation.messages).toHaveLength(0)
    expect(run.gate?.status).toBe('pending')
    const sent = applyNurtureHitl(conversation, clock, 'approved')
    expect(sent.messages).toHaveLength(1)
  })
})
