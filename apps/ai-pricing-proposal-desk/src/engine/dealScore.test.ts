import { describe, expect, test } from 'bun:test'
import { requiredApprover } from './approval'
import { buildHistory, buildOpenDeals } from './dataset'
import { guideDeal } from './dealScore'
import { fitWinModel } from './winProbability'

describe('dealScore', () => {
  test('guidance stays inside the walk-away discount and names an approver', () => {
    const history = buildHistory()
    const model = fitWinModel(history)
    const deal = buildOpenDeals()[1]!
    const guidance = guideDeal(deal, history, model)
    expect(guidance.recommendedDiscountBps).toBeLessThanOrEqual(guidance.walkAwayDiscountBps)
    expect(guidance.approver.role).toBe(requiredApprover(guidance.recommendedDiscountBps).role)
    expect(guidance.score.composite).toBeGreaterThan(0)
    expect(guidance.curve.length).toBeGreaterThan(10)
  })

  test('approval matrix escalates with discount', () => {
    expect(requiredApprover(400).role).toBe('менеджер сделки')
    expect(requiredApprover(800).role).toBe('руководитель направления')
    expect(requiredApprover(1_400).role).toBe('коммерческий директор')
    expect(requiredApprover(2_000).role).toBe('генеральный директор')
  })
})
