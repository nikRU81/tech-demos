import { describe, expect, test } from 'bun:test'
import { buildHistory, buildOpenDeals } from './dataset'
import { fitWinModel, winProbability } from './winProbability'

describe('winProbability', () => {
  test('fitted discount weight is positive and a larger discount raises win odds', () => {
    const history = buildHistory()
    const model = fitWinModel(history)
    const deal = buildOpenDeals()[0]!
    const wins = history.filter((row) => row.won).length
    const majority = Math.max(wins, history.length - wins) / history.length
    expect(model.weights[1]).toBeGreaterThan(0)
    expect(model.accuracy).toBeGreaterThan(majority + 0.08)
    const low = winProbability(model, deal, 200)
    const high = winProbability(model, deal, 2_200)
    expect(high).toBeGreaterThan(low)
  })
})
