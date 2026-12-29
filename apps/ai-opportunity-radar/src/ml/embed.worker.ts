/// <reference lib="webworker" />
import { pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers'
import type { EmbedRequest, EmbedResponse } from './protocol'

const MODEL = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2'

let extractor: FeatureExtractionPipeline | null = null

function post(message: EmbedResponse) {
  self.postMessage(message)
}

async function loadModel() {
  if (extractor) return extractor
  post({ type: 'progress', detail: 'Загрузка MiniLM' })
  extractor = await pipeline('feature-extraction', MODEL, {
    progress_callback: (event: { status?: string; file?: string; progress?: number }) => {
      if (event.status === 'progress' && event.file) {
        post({
          type: 'progress',
          detail: `${event.file} ${Math.round(event.progress ?? 0)}%`,
        })
      }
    },
  })
  post({ type: 'ready', model: MODEL })
  return extractor
}

self.addEventListener('message', async (event: MessageEvent<EmbedRequest>) => {
  try {
    const model = await loadModel()
    if (event.data.type === 'load') return
    const vectors: number[][] = []
    for (const text of event.data.texts) {
      const output = await model(text, { pooling: 'mean', normalize: true })
      const data = Array.from(output.data as Float32Array)
      vectors.push(data)
    }
    post({ type: 'vectors', requestId: event.data.requestId, vectors })
  } catch (error) {
    post({
      type: 'error',
      message: error instanceof Error ? error.message : 'Не удалось загрузить модель',
    })
  }
})
