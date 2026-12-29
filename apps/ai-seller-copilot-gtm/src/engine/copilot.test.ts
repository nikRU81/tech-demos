import { describe, expect, test } from 'bun:test'
import { runCopilot, validateOpportunity } from './copilot'
import { seedAccounts, seedOpportunities } from './seed'

describe('seller copilot', () => {
  const accounts = seedAccounts()
  const opportunities = seedOpportunities(accounts)
  const opportunity = opportunities[0]!
  const account = accounts.find((item) => item.id === opportunity.accountId)!

  test('validates opportunity against account facts', () => {
    const verdict = validateOpportunity(account, opportunity)
    expect(verdict.reasons.length).toBeGreaterThan(1)
    expect(verdict.citations.length).toBeGreaterThan(0)
    expect(verdict.citations[0]?.accountId).toBe(account.id)
  })

  test('brief cites source records and drafts outreach', () => {
    const brief = runCopilot(account, opportunity)
    expect(brief.valueProposition).toContain(account.name)
    expect(brief.outreach).toContain(account.contactName)
    expect(brief.citations.every((citation) => citation.factId.startsWith(account.id))).toBe(true)
    expect(brief.nextBestAction.length).toBeGreaterThan(10)
  })
})
