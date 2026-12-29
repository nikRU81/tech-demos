import { INTENT_PROTOTYPES, classifyIntent, classifyIntentLexical, type IntentResult } from '@/engine/intent'
import type { IntentLabel } from '@/engine/schema'

export type IntentEngineStatus = {
  name: 'embeddings' | 'bm25'
  detail: string
}

type WorkerResponse =
  | { id: number; ok: true; vectors: number[][]; model: string }
  | { id: number; ok: false; message: string }

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, { resolve: (value: number[][]) => void; reject: (error: Error) => void }>()
let prototypeCache: Record<IntentLabel, number[][]> | null = null
let status: IntentEngineStatus = {
  name: 'bm25',
  detail: 'BM25 и словарь маркеров',
}

function ensureWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('../workers/embed.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const payload = event.data
      const waiter = pending.get(payload.id)
      if (!waiter) return
      pending.delete(payload.id)
      if (payload.ok) waiter.resolve(payload.vectors)
      else waiter.reject(new Error(payload.message))
    }
    worker.onerror = () => {
      for (const waiter of pending.values()) {
        waiter.reject(new Error('worker error'))
      }
      pending.clear()
    }
  }
  return worker
}

async function embed(texts: string[]): Promise<number[][]> {
  const id = nextId
  nextId += 1
  const instance = ensureWorker()
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    instance.postMessage({ id, texts })
  })
}

export function getIntentEngineStatus(): IntentEngineStatus {
  return status
}

export async function warmupIntentEngine(): Promise<IntentEngineStatus> {
  try {
    const labels = Object.keys(INTENT_PROTOTYPES) as IntentLabel[]
    const texts = labels.flatMap((label) => [...INTENT_PROTOTYPES[label]])
    const vectors = await embed(texts)
    const cache = {
      interested: [],
      objection: [],
      not_now: [],
      unsubscribe: [],
    } as Record<IntentLabel, number[][]>
    let cursor = 0
    for (const label of labels) {
      const count = INTENT_PROTOTYPES[label].length
      cache[label] = vectors.slice(cursor, cursor + count)
      cursor += count
    }
    prototypeCache = cache
    status = {
      name: 'embeddings',
      detail: 'Xenova/paraphrase-multilingual-MiniLM-L12-v2',
    }
  } catch {
    prototypeCache = null
    status = {
      name: 'bm25',
      detail: 'BM25 и словарь маркеров, модель эмбеддингов недоступна',
    }
  }
  return status
}

export async function classifyReply(text: string): Promise<IntentResult> {
  if (!prototypeCache) {
    return classifyIntentLexical(text)
  }
  try {
    const [textVector] = await embed([text])
    if (!textVector) return classifyIntentLexical(text)
    return classifyIntent(text, { textVector, prototypeVectors: prototypeCache })
  } catch {
    return classifyIntentLexical(text)
  }
}
