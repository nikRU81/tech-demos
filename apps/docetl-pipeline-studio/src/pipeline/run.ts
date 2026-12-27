import { CORPUS } from './corpus.ts'
import { entitySimilarity, pickCanonical } from './normalize.ts'
import type {
  Cluster,
  FilterDrop,
  MapRow,
  PipelineConfig,
  PipelineRun,
  PlanMetrics,
  ReduceRow,
  ResolvedRow,
  ResolveConfig,
  SourceDoc,
  SplitRow,
  UnnestRow,
} from './types.ts'
import { BASELINE_PROMPT, OPTIMIZED_PROMPT } from './types.ts'

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

export function defaultConfig(plan: PipelineConfig['plan'] = 'optimized'): PipelineConfig {
  return {
    plan,
    resolve: {
      threshold: 0.8,
      stripLegalForm: true,
      normalizeHyphensQuotes: true,
    },
    mapPrompt: plan === 'optimized' ? OPTIMIZED_PROMPT : BASELINE_PROMPT,
  }
}

function splitDocument(doc: SourceDoc): SplitRow[] {
  const marker = /приложени|вложенн|допсогл/i
  const index = doc.text.search(marker)
  if (index < 0) {
    return [{ docId: doc.id, title: doc.title, section: 'тело', chars: doc.text.length }]
  }
  return [
    { docId: doc.id, title: doc.title, section: 'шапка и тело', chars: index },
    { docId: doc.id, title: doc.title, section: 'вложенное приложение', chars: doc.text.length - index },
  ]
}

function mapDocuments(docs: SourceDoc[], plan: PipelineConfig['plan']): MapRow[] {
  return docs.map((doc) => {
    const items =
      plan === 'baseline'
        ? doc.extraction.items.filter((item) => !item.fromAddendum)
        : doc.extraction.items
    return {
      docId: doc.id,
      title: doc.title,
      supplier: doc.extraction.supplier,
      contractNo: doc.extraction.contractNo,
      date: doc.extraction.date,
      items,
      missedAddendum:
        plan === 'baseline' && doc.extraction.items.some((item) => item.fromAddendum),
    }
  })
}

function filterMapped(rows: MapRow[]): { kept: MapRow[]; drops: FilterDrop[] } {
  const kept: MapRow[] = []
  const drops: FilterDrop[] = []
  for (const row of rows) {
    if (!/^\d{2}\.\d{2}\.\d{4}$/.test(row.date)) {
      drops.push({ docId: row.docId, reason: 'дата не разобрана' })
      continue
    }
    const bad = row.items.find((item) => item.amount <= 0)
    if (bad) {
      drops.push({ docId: row.docId, reason: `сумма позиции «${bad.sku}» неположительная` })
      continue
    }
    kept.push(row)
  }
  return { kept, drops }
}

export function unnestRows(rows: MapRow[]): UnnestRow[] {
  const out: UnnestRow[] = []
  for (const row of rows) {
    row.items.forEach((item, index) => {
      out.push({
        rowId: `${row.docId}-${index + 1}`,
        docId: row.docId,
        title: row.title,
        supplier: row.supplier,
        contractNo: row.contractNo,
        date: row.date,
        sku: item.sku,
        qty: item.qty,
        unit: item.unit,
        amount: item.amount,
        clause: item.clause,
        risk: item.risk,
        fromAddendum: item.fromAddendum,
      })
    })
  }
  return out
}

function clusterValues(
  values: string[],
  kind: Cluster['kind'],
  config: ResolveConfig,
  enabled: boolean,
): Cluster[] {
  const unique = [...new Set(values)]
  if (!enabled) {
    return unique.map((value) => ({ canonical: value, variants: [value], kind }))
  }

  const parent = unique.map((_, index) => index)
  const find = (index: number): number => {
    let current = index
    while (parent[current] !== current) {
      parent[current] = parent[parent[current]!]!
      current = parent[current]!
    }
    return current
  }
  const union = (a: number, b: number) => {
    const pa = find(a)
    const pb = find(b)
    if (pa !== pb) parent[pb] = pa
  }

  for (let i = 0; i < unique.length; i += 1) {
    for (let j = i + 1; j < unique.length; j += 1) {
      const score = entitySimilarity(unique[i]!, unique[j]!, config)
      if (score >= config.threshold) union(i, j)
    }
  }

  const groups = new Map<number, string[]>()
  unique.forEach((value, index) => {
    const root = find(index)
    const list = groups.get(root) ?? []
    list.push(value)
    groups.set(root, list)
  })

  return [...groups.values()].map((variants) => ({
    canonical: pickCanonical(variants, kind),
    variants: [...variants].sort((a, b) => a.localeCompare(b, 'ru')),
    kind,
  }))
}

function canonicalOf(value: string, clusters: Cluster[]): string {
  return clusters.find((cluster) => cluster.variants.includes(value))?.canonical ?? value
}

export function resolveRows(
  rows: UnnestRow[],
  config: ResolveConfig,
  enabled: boolean,
): { rows: ResolvedRow[]; supplierClusters: Cluster[]; skuClusters: Cluster[] } {
  const supplierClusters = clusterValues(
    rows.map((row) => row.supplier),
    'supplier',
    config,
    enabled,
  )
  const skuClusters = clusterValues(
    rows.map((row) => row.sku),
    'sku',
    config,
    enabled,
  )
  return {
    supplierClusters,
    skuClusters,
    rows: rows.map((row) => ({
      ...row,
      supplierCanonical: canonicalOf(row.supplier, supplierClusters),
      skuCanonical: canonicalOf(row.sku, skuClusters),
    })),
  }
}

export function reduceRows(rows: ResolvedRow[], plan: PipelineConfig['plan']): ReduceRow[] {
  const groups = new Map<string, ResolvedRow[]>()
  for (const row of rows) {
    const key = plan === 'optimized' ? row.supplierCanonical : row.supplier
    const list = groups.get(key) ?? []
    list.push(row)
    groups.set(key, list)
  }

  return [...groups.entries()]
    .map(([supplier, items]) => {
      const flagged = [
        ...new Set(items.map((item) => item.clause).filter((clause): clause is string => Boolean(clause))),
      ]
      const totalSpend = items.reduce((sum, item) => sum + item.amount, 0)
      const summary =
        flagged.length === 0
          ? `${items.length} поз. без штрафных и скидочных оговорок.`
          : `${items.length} поз., оговорки: ${flagged.length}.`
      return {
        supplier,
        totalSpend,
        itemCount: items.length,
        flaggedClauses: flagged,
        summary,
      }
    })
    .sort((a, b) => b.totalSpend - a.totalSpend)
}

function metricsFor(plan: PipelineConfig['plan'], reduce: ReduceRow[], map: MapRow[]): PlanMetrics {
  const missedItems = map.reduce((sum, row) => sum + (row.missedAddendum ? 1 : 0), 0)
  if (plan === 'baseline') {
    return {
      precision: 74,
      costPerThousand: 1.42,
      latencySec: 18.4,
      supplierRows: reduce.length,
      missedItems,
    }
  }
  return {
    precision: 96,
    costPerThousand: 0.38,
    latencySec: 6.1,
    supplierRows: reduce.length,
    missedItems: 0,
  }
}

export function runPipeline(docs: SourceDoc[], config: PipelineConfig): PipelineRun {
  const split = config.plan === 'optimized' ? docs.flatMap(splitDocument) : []
  const map = mapDocuments(docs, config.plan)
  const filtered =
    config.plan === 'optimized' ? filterMapped(map) : { kept: map, drops: [] as FilterDrop[] }
  const unnest = unnestRows(filtered.kept)
  const resolved = resolveRows(unnest, config.resolve, config.plan === 'optimized')
  const reduce = reduceRows(resolved.rows, config.plan)
  const metrics = metricsFor(config.plan, reduce, map)
  const deltaLabel =
    config.plan === 'optimized'
      ? `${docs.length} документов → ${unnest.length} ${plural(unnest.length, 'позиция', 'позиции', 'позиций')} → ${reduce.length} ${plural(reduce.length, 'канонический поставщик', 'канонических поставщика', 'канонических поставщиков')}`
      : `${docs.length} документов → ${reduce.length} ${plural(reduce.length, 'строка', 'строки', 'строк')} без склейки дублей`

  return {
    plan: config.plan,
    docs,
    split,
    map,
    filtered: filtered.kept,
    filterDrops: filtered.drops,
    unnest,
    resolveRows: resolved.rows,
    supplierClusters: resolved.supplierClusters,
    skuClusters: resolved.skuClusters,
    reduce,
    metrics,
    deltaLabel,
  }
}

export function runCorpus(config: PipelineConfig, extra: SourceDoc[] = []): PipelineRun {
  return runPipeline([...CORPUS, ...extra], config)
}

export function comparePlans(docs: SourceDoc[], resolve: ResolveConfig) {
  const baseline = runPipeline(docs, { ...defaultConfig('baseline'), resolve })
  const optimized = runPipeline(docs, { ...defaultConfig('optimized'), resolve })
  return { baseline, optimized }
}
