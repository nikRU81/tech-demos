import type { RetrievalEngine } from '@/engine/signals'
import { prototypeQueries } from '@/engine/signals'
import type { Signal, TriggerKind } from '@/engine/schemas'
import type { EmbedRequest, EmbedResponse } from './protocol'

export interface SemanticReady {
  engine: RetrievalEngine
  modelLabel: string
  vectors: Map<string, number[]>
  prototypes: Record<Exclude<TriggerKind, 'none'>, number[][]>
}

function requestEmbed(worker: Worker, texts: string[]): Promise<number[][]> {
  const requestId = crypto.randomUUID()
  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent<EmbedResponse>) => {
      if (event.data.type === 'vectors' && event.data.requestId === requestId) {
        worker.removeEventListener('message', onMessage)
        resolve(event.data.vectors)
      }
      if (event.data.type === 'error') {
        worker.removeEventListener('message', onMessage)
        reject(new Error(event.data.message))
      }
    }
    worker.addEventListener('message', onMessage)
    const payload: EmbedRequest = { type: 'embed', requestId, texts }
    worker.postMessage(payload)
  })
}

export function startEmbeddingWorker(
  onProgress: (detail: string) => void,
): { worker: Worker; ready: Promise<void> } {
  const worker = new Worker(new URL('./embed.worker.ts', import.meta.url), { type: 'module' })
  const ready = new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('Модель не ответила вовремя'))
    }, 25000)
    const onMessage = (event: MessageEvent<EmbedResponse>) => {
      if (event.data.type === 'progress') onProgress('Загрузка семантической модели')
      if (event.data.type === 'ready') {
        window.clearTimeout(timer)
        worker.removeEventListener('message', onMessage)
        resolve()
      }
      if (event.data.type === 'error') {
        window.clearTimeout(timer)
        worker.removeEventListener('message', onMessage)
        reject(new Error(event.data.message))
      }
    }
    worker.addEventListener('message', onMessage)
    worker.postMessage({ type: 'load' } satisfies EmbedRequest)
  })
  return { worker, ready }
}

export async function buildSemanticIndex(
  worker: Worker,
  signals: Signal[],
): Promise<SemanticReady> {
  const prototypesRaw = prototypeQueries()
  const protoEntries = Object.entries(prototypesRaw) as Array<
    [Exclude<TriggerKind, 'none'>, string[]]
  >
  const protoTexts = protoEntries.flatMap(([, texts]) => texts)
  const protoVectors = await requestEmbed(worker, protoTexts)
  const prototypes = {} as Record<Exclude<TriggerKind, 'none'>, number[][]>
  let cursor = 0
  for (const [trigger, texts] of protoEntries) {
    prototypes[trigger] = protoVectors.slice(cursor, cursor + texts.length)
    cursor += texts.length
  }
  const signalVectors = await requestEmbed(
    worker,
    signals.map((signal) => `${signal.title}. ${signal.body}`),
  )
  const vectors = new Map<string, number[]>()
  signals.forEach((signal, index) => {
    const vector = signalVectors[index]
    if (vector) vectors.set(signal.id, vector)
  })
  return {
    engine: 'minilm',
    modelLabel: 'MiniLM multilingual',
    vectors,
    prototypes,
  }
}
