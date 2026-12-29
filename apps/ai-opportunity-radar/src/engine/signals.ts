import MiniSearch from 'minisearch'
import { differenceInCalendarDays, parseISO } from 'date-fns'
import { KIND_TRIGGER, TRIGGER_PROTOTYPES } from './catalog'
import type {
  Company,
  Dataset,
  Signal,
  TriggerKind,
} from './schemas'

export type RetrievalEngine = 'minilm' | 'bm25'

export interface IndexedSignal extends Signal {
  text: string
}

export interface TriggerHit {
  signalId: string
  companyId: string
  trigger: TriggerKind
  confidence: number
  engine: RetrievalEngine
  evidence: string
}

export interface SignalIndex {
  engine: RetrievalEngine
  search: (query: string, limit?: number) => Array<{ id: string; score: number }>
}

const KEYWORDS: Record<Exclude<TriggerKind, 'none'>, string[]> = {
  capacity_expansion: ['мощност', 'расшир', 'выпуск', 'найм', 'вакан'],
  new_site: ['площадк', 'завод', 'терминал', 'строительств'],
  procurement_window: ['тендер', 'конкурс', 'закуп', 'заявк'],
  maintenance_cycle: ['ремонт', 'тоир', 'остановоч', 'сервис'],
  compliance_upgrade: ['требован', 'безопасност', 'модерниз', 'соответств'],
  leadership_change: ['назначен', 'директор', 'руководств'],
}

export function signalText(signal: Signal): string {
  return `${signal.title}. ${signal.body}`
}

export function buildBm25Index(signals: Signal[]): SignalIndex {
  const mini = new MiniSearch<IndexedSignal>({
    fields: ['title', 'body', 'text'],
    storeFields: ['id'],
    searchOptions: {
      boost: { title: 2.2, body: 1 },
      prefix: true,
      fuzzy: 0.15,
    },
  })
  mini.addAll(
    signals.map((signal) => ({
      ...signal,
      text: signalText(signal),
    })),
  )
  return {
    engine: 'bm25',
    search: (query, limit = 12) =>
      mini.search(query).slice(0, limit).map((hit) => ({
        id: String(hit.id),
        score: hit.score,
      })),
  }
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  const n = Math.min(a.length, b.length)
  for (let i = 0; i < n; i += 1) {
    const av = a[i] ?? 0
    const bv = b[i] ?? 0
    dot += av * bv
    na += av * av
    nb += bv * bv
  }
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

export function classifyByKeywords(signal: Signal): { trigger: TriggerKind; confidence: number } {
  const text = signalText(signal).toLowerCase()
  let best: TriggerKind = KIND_TRIGGER[signal.kind]
  let bestScore = 0
  for (const [trigger, words] of Object.entries(KEYWORDS) as Array<
    [Exclude<TriggerKind, 'none'>, string[]]
  >) {
    const hits = words.filter((word) => text.includes(word)).length
    if (hits > bestScore) {
      bestScore = hits
      best = trigger
    }
  }
  if (bestScore === 0) {
    return { trigger: KIND_TRIGGER[signal.kind], confidence: 0.46 }
  }
  return { trigger: best, confidence: Math.min(0.95, 0.52 + bestScore * 0.12) }
}

export function classifyByEmbeddings(
  signal: Signal,
  vector: number[],
  prototypes: Record<Exclude<TriggerKind, 'none'>, number[][]>,
): { trigger: TriggerKind; confidence: number } {
  let best: TriggerKind = 'none'
  let bestScore = 0
  for (const [trigger, vectors] of Object.entries(prototypes) as Array<
    [Exclude<TriggerKind, 'none'>, number[][]]
  >) {
    const score = Math.max(...vectors.map((proto) => cosine(vector, proto)), 0)
    if (score > bestScore) {
      bestScore = score
      best = trigger
    }
  }
  if (bestScore < 0.28) {
    return classifyByKeywords(signal)
  }
  return { trigger: best, confidence: Math.min(0.98, bestScore) }
}

export function extractTriggers(
  dataset: Dataset,
  engine: RetrievalEngine,
  vectors?: Map<string, number[]>,
  prototypes?: Record<Exclude<TriggerKind, 'none'>, number[][]>,
): TriggerHit[] {
  return dataset.signals.map((signal) => {
    const vector = vectors?.get(signal.id)
    const classified =
      engine === 'minilm' && vector && prototypes
        ? classifyByEmbeddings(signal, vector, prototypes)
        : classifyByKeywords(signal)
    return {
      signalId: signal.id,
      companyId: signal.companyId,
      trigger: classified.trigger,
      confidence: classified.confidence,
      engine,
      evidence: signal.title,
    }
  })
}

export function recencyDays(signal: Signal, asOf: string): number {
  return Math.max(0, differenceInCalendarDays(parseISO(asOf), parseISO(signal.publishedAt)))
}

export function enrichAccount(
  company: Company,
  signals: Signal[],
  hits: TriggerHit[],
): Company {
  const companyHits = hits.filter((hit) => hit.companyId === company.id && hit.trigger !== 'none')
  const kinds = new Set(signals.filter((signal) => signal.companyId === company.id).map((s) => s.kind))
  const likely = new Set(company.likelyNeeds)
  if (kinds.has('site') || kinds.has('capex')) likely.add('commissioning')
  if (kinds.has('regulatory')) likely.add('valves')
  if (companyHits.some((hit) => hit.trigger === 'maintenance_cycle')) likely.add('maintenance')
  return {
    ...company,
    likelyNeeds: [...likely],
  }
}

export function prototypeQueries(): Record<Exclude<TriggerKind, 'none'>, string[]> {
  return TRIGGER_PROTOTYPES
}
