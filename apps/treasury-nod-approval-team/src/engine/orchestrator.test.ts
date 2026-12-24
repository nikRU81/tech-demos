import { describe, expect, test } from 'bun:test'
import { defaultPayments, defaultRules } from '../domain/seed'
import { evaluateAll } from './orchestrator'

describe('agent evaluation engine', () => {
  test('duplicate invoice is blocked by primary agent', () => {
    const evaluations = evaluateAll(defaultPayments(), defaultRules())
    const dup = evaluations['pay-2']
    expect(dup.agents.primary.verdict).toBe('block')
    expect(dup.compositeFlag).toBe('blocked')
  })

  test('contract price variance is flagged', () => {
    const evaluations = evaluateAll(defaultPayments(), defaultRules())
    expect(evaluations['pay-3'].agents.primary.verdict).toBe('warn')
  })

  test('subcontract overrun blocks limits agent', () => {
    const evaluations = evaluateAll(defaultPayments(), defaultRules())
    expect(evaluations['pay-6'].agents.limits.verdict).toBe('block')
  })

  test('large week-2 equipment payment contributes to forecast warning', () => {
    const evaluations = evaluateAll(defaultPayments(), defaultRules())
    expect(evaluations['pay-5'].agents.limits.verdict).not.toBe('pass')
  })

  test('treasurer always stops at approval gate for pending', () => {
    const evaluations = evaluateAll(defaultPayments(), defaultRules())
    for (const ev of Object.values(evaluations)) {
      expect(ev.gateOpen).toBe(false)
    }
  })

  test('act discrepancy above 2% blocks when rule active', () => {
    const evaluations = evaluateAll(defaultPayments(), defaultRules())
    expect(evaluations['pay-13'].agents.primary.verdict).toBe('block')
  })
})