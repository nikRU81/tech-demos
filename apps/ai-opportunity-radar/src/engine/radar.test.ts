import { describe, expect, test } from 'bun:test'
import { generateDataset } from './dataset'
import { runRadarAgent } from './agent'
import { findWhitespace } from './whitespace'
import { scoreOpportunity, rankOpportunities } from './scoring'
import { extractTriggers, buildBm25Index } from './signals'
import { routeOpportunities, currentLoad, reassignOpportunity } from './routing'
import { DatasetSchema } from './schemas'

describe('dataset', () => {
  test('seeded generator yields 120 companies and 300 signals', () => {
    const dataset = generateDataset()
    expect(DatasetSchema.parse(dataset).companies).toHaveLength(120)
    expect(dataset.signals).toHaveLength(300)
    expect(dataset.sellers).toHaveLength(8)
    expect(generateDataset().companies[0]?.name).toBe(dataset.companies[0]?.name)
  })
})

describe('signals', () => {
  test('BM25 finds a tender by procurement wording', () => {
    const dataset = generateDataset()
    const index = buildBm25Index(dataset.signals)
    const hits = index.search('тендер поставка', 5)
    expect(hits.length).toBeGreaterThan(0)
    const signal = dataset.signals.find((item) => item.id === hits[0]?.id)
    expect(signal?.kind).toBe('tender')
  })

  test('keyword classifier marks tenders as procurement windows', () => {
    const dataset = generateDataset()
    const hits = extractTriggers(dataset, 'bm25')
    const tender = dataset.signals.find((signal) => signal.kind === 'tender')
    const hit = hits.find((item) => item.signalId === tender?.id)
    expect(hit?.trigger).toBe('procurement_window')
  })
})

describe('whitespace and scoring', () => {
  test('whitespace lists a product the account does not already buy', () => {
    const dataset = generateDataset()
    const company = dataset.companies.find((item) => item.currentProducts.length > 0)
    expect(company).toBeDefined()
    if (!company) return
    const items = findWhitespace(company)
    expect(items.length).toBeGreaterThan(0)
    expect(company.currentProducts.includes(items[0]!.productId)).toBe(false)
  })

  test('score stays in 0..100 and ranking is descending', () => {
    const dataset = generateDataset()
    const hits = extractTriggers(dataset, 'bm25')
    const scored = dataset.companies.slice(0, 12).map((company) => {
      const whitespace = findWhitespace(company)[0]!
      return scoreOpportunity({
        company,
        whitespace,
        signals: dataset.signals,
        hits,
        asOf: dataset.asOf,
      })
    })
    for (const opportunity of scored) {
      expect(opportunity.score).toBeGreaterThanOrEqual(0)
      expect(opportunity.score).toBeLessThanOrEqual(100)
      expect(opportunity.factors).toHaveLength(4)
    }
    const ranked = rankOpportunities(scored)
    for (let i = 1; i < ranked.length; i += 1) {
      expect(ranked[i - 1]!.score).toBeGreaterThanOrEqual(ranked[i]!.score)
    }
  })
})

describe('routing', () => {
  test('capacity-aware assignment never exceeds seller capacity on the first wave', async () => {
    const dataset = generateDataset()
    const result = await runRadarAgent(dataset, { topN: 24 })
    const load = currentLoad(result.artifacts.assignments, dataset.sellers)
    for (const row of load) {
      expect(row.assigned).toBeLessThanOrEqual(row.capacity)
    }
    expect(result.artifacts.assignments).toHaveLength(24)
  })

  test('reassign moves the opportunity to another seller', async () => {
    const dataset = generateDataset()
    const result = await runRadarAgent(dataset, { topN: 8 })
    const first = result.artifacts.assignments[0]
    expect(first).toBeDefined()
    if (!first) return
    const other = dataset.sellers.find((seller) => seller.id !== first.sellerId)
    expect(other).toBeDefined()
    if (!other) return
    const next = reassignOpportunity(result.artifacts.assignments, first.opportunityId, other.id)
    const moved = next.find((assignment) => assignment.opportunityId === first.opportunityId)
    expect(moved?.sellerId).toBe(other.id)
    expect(moved?.status).toBe('reassigned')
  })
})

describe('agent pipeline', () => {
  test('run produces plan-tool-observation-decision trace, battlecards and citations', async () => {
    const dataset = generateDataset()
    const result = await runRadarAgent(dataset)
    const phases = new Set(result.steps.map((step) => step.phase))
    expect(phases.has('plan')).toBe(true)
    expect(phases.has('tool')).toBe(true)
    expect(phases.has('observation')).toBe(true)
    expect(phases.has('decision')).toBe(true)
    expect(result.artifacts.battlecards.length).toBeGreaterThan(0)
    expect(result.artifacts.battlecards[0]?.citations.length).toBeGreaterThan(0)
    expect(result.artifacts.funnel.tamMln).toBeGreaterThan(result.artifacts.funnel.samMln)
    expect(result.steps.at(-1)?.title).toContain('Шлюз')
  })

  test('routeOpportunities prefers home territory when capacity remains', () => {
    const dataset = generateDataset()
    const company = dataset.companies[0]!
    const opportunity = {
      id: 'opp-test',
      companyId: company.id,
      productId: 'pumps' as const,
      trigger: 'procurement_window' as const,
      signalIds: [],
      whitespace: true,
      valuePotential: 80,
      fit: 80,
      timing: 80,
      conversion: 80,
      score: 80,
      factors: [
        { key: 'value' as const, label: 'v', score: 80, weight: 0.3, reasons: ['a'] },
        { key: 'fit' as const, label: 'f', score: 80, weight: 0.25, reasons: ['a'] },
        { key: 'timing' as const, label: 't', score: 80, weight: 0.25, reasons: ['a'] },
        { key: 'conversion' as const, label: 'c', score: 80, weight: 0.2, reasons: ['a'] },
      ],
      estimatedMln: 10,
    }
    const assignments = routeOpportunities([opportunity], dataset.companies, dataset.sellers)
    const seller = dataset.sellers.find((item) => item.id === assignments[0]?.sellerId)
    expect(seller?.territory).toBe(company.region)
  })
})
