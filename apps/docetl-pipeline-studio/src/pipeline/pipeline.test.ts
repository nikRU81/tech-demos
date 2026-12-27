import { describe, expect, test } from 'bun:test'
import { CORPUS } from './corpus.ts'
import { documentFromPaste } from './extract.ts'
import { comparePlans, defaultConfig, reduceRows, resolveRows, runCorpus, unnestRows } from './run.ts'
import { buildPipelineYaml } from './yaml.ts'

describe('map', () => {
  test('optimized map keeps nested addendum items', () => {
    const run = runCorpus(defaultConfig('optimized'))
    const addendum = run.map.find((row) => row.docId === 'd4')
    expect(addendum?.items).toHaveLength(3)
    expect(addendum?.missedAddendum).toBe(false)
    expect(run.map).toHaveLength(10)
  })

  test('baseline map drops nested addendum items', () => {
    const run = runCorpus(defaultConfig('baseline'))
    const addendum = run.map.find((row) => row.docId === 'd4')
    expect(addendum?.items).toHaveLength(1)
    expect(addendum?.missedAddendum).toBe(true)
    const service = run.map.find((row) => row.docId === 'd9')
    expect(service?.items).toHaveLength(1)
  })
})

describe('unnest', () => {
  test('flattens nested items into one row per position', () => {
    const run = runCorpus(defaultConfig('optimized'))
    expect(run.unnest).toHaveLength(24)
    expect(run.unnest.every((row) => row.sku.length > 0 && row.amount > 0)).toBe(true)
    const exploded = unnestRows(run.map)
    expect(exploded).toHaveLength(run.unnest.length)
  })
})

describe('resolve', () => {
  test('default threshold merges supplier spelling variants', () => {
    const run = runCorpus(defaultConfig('optimized'))
    const vector = run.supplierClusters.find((cluster) => cluster.canonical.includes('ВекторСнаб'))
    expect(vector?.variants.length).toBe(3)
    expect(run.supplierClusters).toHaveLength(5)
    expect(run.reduce).toHaveLength(5)
    expect(run.deltaLabel).toContain('24 позиции')
  })

  test('raising the threshold splits the near-duplicate steel supplier and changes totals', () => {
    const loose = runCorpus({
      ...defaultConfig('optimized'),
      resolve: { threshold: 0.8, stripLegalForm: true, normalizeHyphensQuotes: true },
    })
    const strict = runCorpus({
      ...defaultConfig('optimized'),
      resolve: { threshold: 0.9, stripLegalForm: true, normalizeHyphensQuotes: true },
    })
    expect(strict.supplierClusters.length).toBeGreaterThan(loose.supplierClusters.length)
    const steelLoose = loose.reduce.find((row) => row.supplier.includes('СтальКомплект'))
    const steelStrict = strict.reduce.find((row) => row.supplier === 'ООО «СтальКомплект»')
    expect(steelLoose?.totalSpend).toBeGreaterThan(steelStrict?.totalSpend ?? 0)
  })

  test('turning off normalization keeps more raw supplier clusters', () => {
    const normalized = runCorpus(defaultConfig('optimized'))
    const raw = runCorpus({
      ...defaultConfig('optimized'),
      resolve: { threshold: 0.8, stripLegalForm: false, normalizeHyphensQuotes: false },
    })
    expect(raw.supplierClusters.length).toBeGreaterThan(normalized.supplierClusters.length)
  })
})

describe('reduce', () => {
  test('optimized aggregation totals spend by canonical supplier', () => {
    const run = runCorpus(defaultConfig('optimized'))
    const byName = Object.fromEntries(run.reduce.map((row) => [row.supplier, row.totalSpend]))
    expect(byName['АО «АВРОРА-МАШ»']).toBe(331000)
    expect(byName['ООО «ВекторСнаб»']).toBe(170800)
    expect(byName['ООО «ПромЛогистика»']).toBe(70800)
    expect(byName['ООО «СтальКомплект»']).toBe(346700)
    expect(byName['ООО «Крон-Сервис»']).toBe(67400)
    const total = run.reduce.reduce((sum, row) => sum + row.totalSpend, 0)
    expect(total).toBe(986700)
  })

  test('baseline reduce leaves duplicate supplier rows unmerged', () => {
    const run = runCorpus(defaultConfig('baseline'))
    expect(run.reduce.length).toBeGreaterThan(5)
    const total = run.reduce.reduce((sum, row) => sum + row.totalSpend, 0)
    expect(total).toBe(944700)
  })
})

describe('optimizer metrics', () => {
  test('optimized plan raises precision and cuts cost', () => {
    const { baseline, optimized } = comparePlans(CORPUS, defaultConfig('optimized').resolve)
    expect(baseline.metrics.precision).toBe(74)
    expect(optimized.metrics.precision).toBe(96)
    expect(baseline.metrics.costPerThousand).toBe(1.42)
    expect(optimized.metrics.costPerThousand).toBe(0.38)
    expect(optimized.metrics.latencySec).toBeLessThan(baseline.metrics.latencySec)
    expect(optimized.reduce.length).toBeLessThan(baseline.reduce.length)
  })
})

describe('pipeline.yaml', () => {
  test('optimized yaml lists rewritten operators and the live threshold', () => {
    const yaml = buildPipelineYaml({
      ...defaultConfig('optimized'),
      resolve: { threshold: 0.86, stripLegalForm: true, normalizeHyphensQuotes: true },
    })
    expect(yaml).toContain('type: split')
    expect(yaml).toContain('type: map')
    expect(yaml).toContain('type: code_filter')
    expect(yaml).toContain('type: unnest')
    expect(yaml).toContain('type: resolve')
    expect(yaml).toContain('type: reduce')
    expect(yaml).toContain('blocking_threshold: 0.86')
    expect(yaml).toContain('strip_legal_form')
    expect(yaml).toContain('pipeline:')
    expect(yaml).toContain('operations:')
  })

  test('baseline yaml stays on map then reduce', () => {
    const yaml = buildPipelineYaml(defaultConfig('baseline'))
    expect(yaml).toContain('type: map')
    expect(yaml).toContain('type: reduce')
    expect(yaml).not.toContain('type: unnest')
    expect(yaml).not.toContain('type: resolve')
  })
})

describe('custom document', () => {
  test('pasted text runs through the same pipeline', () => {
    const doc = documentFromPaste(
      'Счёт',
      'ООО «ПромЛогистика»\nДоговор № ПЛ-03/26\n12.03.2026\nПеревозка — 1 рейс — 12 000 руб.',
      1,
    )
    expect(doc.extraction.supplier).toContain('ПромЛогистика')
    expect(doc.extraction.items.length).toBeGreaterThan(0)
    const run = runCorpus(defaultConfig('optimized'), [doc])
    expect(run.docs).toHaveLength(11)
    expect(run.reduce.some((row) => row.supplier.includes('ПромЛогистика'))).toBe(true)
  })
})

describe('resolveRows helper', () => {
  test('identity clusters when resolve is disabled', () => {
    const run = runCorpus(defaultConfig('baseline'))
    const resolved = resolveRows(run.unnest, defaultConfig('baseline').resolve, false)
    expect(resolved.supplierClusters.every((cluster) => cluster.variants.length === 1)).toBe(true)
    const reduced = reduceRows(resolved.rows, 'baseline')
    expect(reduced.length).toBe(run.reduce.length)
  })
})
