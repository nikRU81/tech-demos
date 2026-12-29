import { describe, expect, test } from 'bun:test'
import { applyHitl, runPricingAgent, runProposalAgent } from './agent'
import { INCOMING_PACKAGES } from './corpus'
import { buildHistory, buildOpenDeals } from './dataset'
import { fitWinModel } from './winProbability'

describe('agent', () => {
  test('pricing run reaches the approval gate and accepts a human decision', () => {
    const history = buildHistory()
    const model = fitWinModel(history)
    const run = runPricingAgent(buildOpenDeals()[0]!, history, model)
    expect(run.phase).toBe('awaiting_hitl')
    expect(run.steps.some((step) => step.tool === 'priceWaterfall')).toBe(true)
    expect(run.steps.some((step) => step.phase === 'planning')).toBe(true)
    expect(run.result?.kind).toBe('pricing')
    const approved = applyHitl(run, 'approved')
    expect(approved.phase).toBe('approved')
    expect(approved.steps.some((step) => step.detail.includes('ждёт утверждения'))).toBe(false)
    expect(approved.steps.at(-1)?.title).toBe('Рекомендация утверждена')
  })

  test('proposal run returns clauses, answers and discrepancies', async () => {
    const pack = INCOMING_PACKAGES[1]!
    const run = await runProposalAgent(pack, pack.text)
    expect(run.phase).toBe('awaiting_hitl')
    expect(run.result?.kind).toBe('proposal')
    if (run.result?.kind !== 'proposal') throw new Error('ожидался ответ на запрос')
    expect(run.result.clauses.length).toBeGreaterThan(3)
    expect(run.result.answers.length).toBe(run.result.clauses.length)
    expect(run.result.discrepancies.length).toBeGreaterThan(0)
  })
})
