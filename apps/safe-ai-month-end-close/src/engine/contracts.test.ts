import { describe, expect, test } from 'bun:test'
import { applyTerms, resolveRule } from './contracts'
import { CONTRACT_RULES, COUNTERPARTY_FASTENER } from './seed'

describe('effective-dated amendments', () => {
  test('base contract applies before the November amendment', () => {
    const rule = resolveRule(CONTRACT_RULES, COUNTERPARTY_FASTENER, '2026-11-01')
    expect(rule.id).toBe('CTR-PK-BASE')
  })

  test('signed amendment supersedes the base agreement after its effective date', () => {
    const rule = resolveRule(CONTRACT_RULES, COUNTERPARTY_FASTENER, '2026-11-20')
    expect(rule.id).toBe('AMD-PK-2026-11')
  })

  test('December side letter supersedes the November amendment', () => {
    const rule = resolveRule(CONTRACT_RULES, COUNTERPARTY_FASTENER, '2026-12-31')
    expect(rule.id).toBe('SL-PK-2026-12')
  })

  test('December terms differ from the base rebate by the signed amounts', () => {
    const net = 124_500_000
    const terms = applyTerms(CONTRACT_RULES, COUNTERPARTY_FASTENER, '2026-12-31', net)
    expect(terms.rule.id).toBe('SL-PK-2026-12')
    expect(terms.baseRule.id).toBe('CTR-PK-BASE')
    expect(terms.rebateKopecks).toBe(3_112_500)
    expect(terms.volumeDiscountKopecks).toBe(1_867_500)
    expect(terms.differenceVsBaseKopecks).toBe(4_980_000)
  })
})
