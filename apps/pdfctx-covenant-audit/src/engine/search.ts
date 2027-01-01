import { sectionPath } from './corpus'
import type { CorpusIndex, SearchHit, UnitKind } from './types'

const GLOSSARY: Record<string, string[]> = {
  ebitda: ['ebitda', 'прибыль до процентов'],
  dscr: ['dscr', 'покрытие долга'],
  capex: ['capex', 'капитальн'],
  'чистый долг': ['чистый долг', 'net debt'],
  ликвидность: ['ликвидность', 'денежные средства'],
  ковенант: ['ковенант', 'covenant'],
}

export type SearchOptions = {
  k?: number
  perPageCap?: number
  headingWeight?: number
  glossary?: boolean
  docId?: string
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}./]+/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1)
}

function expand(query: string, glossary: boolean): string[] {
  const tokens = tokenize(query)
  if (!glossary) return tokens
  const extra: string[] = []
  const joined = query.toLowerCase()
  for (const [key, values] of Object.entries(GLOSSARY)) {
    if (joined.includes(key) || tokens.includes(key)) extra.push(...values.flatMap(tokenize))
  }
  return [...new Set([...tokens, ...extra])]
}

function bm25(queryTokens: string[], docTokens: string[], df: Map<string, number>, n: number, avgdl: number): number {
  const tf = new Map<string, number>()
  for (const token of docTokens) tf.set(token, (tf.get(token) ?? 0) + 1)
  const k1 = 1.2
  const b = 0.75
  const dl = docTokens.length || 1
  let score = 0
  for (const term of queryTokens) {
    const freq = tf.get(term) ?? 0
    if (!freq) continue
    const docFreq = df.get(term) ?? 0
    const idf = Math.log(1 + (n - docFreq + 0.5) / (docFreq + 0.5))
    score += (idf * freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (dl / avgdl)))
  }
  return score
}

export function searchCorpus(corpus: CorpusIndex, query: string, options: SearchOptions = {}): SearchHit[] {
  const k = options.k ?? 20
  const perPageCap = options.perPageCap ?? 1
  const headingWeight = options.headingWeight ?? 0.5
  const queryTokens = expand(query, options.glossary ?? true)
  if (queryTokens.length === 0) return []

  const units = options.docId ? corpus.units.filter((unit) => unit.docId === options.docId) : corpus.units
  const docs = units.map((unit) => tokenize(`${unit.text} ${unit.context}`))
  const df = new Map<string, number>()
  for (const tokens of docs) {
    for (const token of new Set(tokens)) df.set(token, (df.get(token) ?? 0) + 1)
  }
  const avgdl = docs.reduce((sum, tokens) => sum + tokens.length, 0) / Math.max(docs.length, 1)

  const scored = units
    .map((unit, i) => {
      let score = bm25(queryTokens, docs[i] ?? [], df, units.length, avgdl)
      const block = corpus.blocks.find((item) => item.id === unit.blockId)
      if (block?.kind === 'heading') score *= headingWeight
      if (unit.kind === 'row') score *= 1.15
      const hay = `${unit.text} ${unit.context}`.toLowerCase()
      if (queryTokens.every((term) => hay.includes(term))) score += 1.5
      return { unit, score, block }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)

  const pageCounts = new Map<string, number>()
  const hits: SearchHit[] = []
  for (const item of scored) {
    const key = `${item.unit.docId}:${item.unit.page}`
    const used = pageCounts.get(key) ?? 0
    if (used >= perPageCap) continue
    pageCounts.set(key, used + 1)
    hits.push({
      unitId: item.unit.id,
      blockId: item.unit.blockId,
      docId: item.unit.docId,
      kind: item.unit.kind as UnitKind,
      page: item.unit.page,
      bbox: item.unit.bbox,
      text: item.unit.text,
      context: item.unit.context,
      score: Number(item.score.toFixed(4)),
      sectionPath: sectionPath(corpus, item.block?.sectionId ?? null),
    })
    if (hits.length >= k) break
  }
  return hits
}
