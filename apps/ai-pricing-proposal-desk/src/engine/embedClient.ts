import type { Embedder } from './retrieval'

interface Pending {
  resolve: (vectors: number[][]) => void
  reject: (error: Error) => void
}

export function createWorkerEmbedder(): Embedder & { dispose: () => void } {
  const worker = new Worker(new URL('../workers/embedWorker.ts', import.meta.url), {
    type: 'module',
  })
  let nextId = 1
  const pending = new Map<number, Pending>()

  worker.onmessage = (event: MessageEvent<{ id: number; ok: boolean; vectors?: number[][]; error?: string }>) => {
    const job = pending.get(event.data.id)
    if (!job) return
    pending.delete(event.data.id)
    if (event.data.ok && event.data.vectors) job.resolve(event.data.vectors)
    else job.reject(new Error(event.data.error ?? 'модель эмбеддингов недоступна'))
  }

  return {
    embed(texts) {
      const id = nextId
      nextId += 1
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
        worker.postMessage({ id, texts })
      })
    },
    dispose() {
      worker.terminate()
    },
  }
}
