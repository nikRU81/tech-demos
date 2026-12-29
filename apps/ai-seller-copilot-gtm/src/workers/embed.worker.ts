/// <reference lib="webworker" />
import { env, pipeline } from '@huggingface/transformers'

env.allowLocalModels = false

const MODEL_ID = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2'

type EmbedRequest = {
  id: number
  texts: string[]
}

type TensorLike = {
  data: ArrayLike<number>
}

type Extractor = (text: string, options: { pooling: 'mean'; normalize: true }) => Promise<TensorLike>

let extractorPromise: Promise<Extractor> | null = null

function getExtractor(): Promise<Extractor> {
  if (!extractorPromise) {
    extractorPromise = pipeline('feature-extraction', MODEL_ID).then((pipe) => pipe as unknown as Extractor)
  }
  return extractorPromise
}

self.onmessage = (event: MessageEvent<EmbedRequest>) => {
  const { id, texts } = event.data
  void (async () => {
    try {
      const extractor = await getExtractor()
      const vectors: number[][] = []
      for (const text of texts) {
        const output = await extractor(text, { pooling: 'mean', normalize: true })
        vectors.push(Array.from(output.data))
      }
      self.postMessage({ id, ok: true, vectors, model: MODEL_ID })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'embedding failed'
      self.postMessage({ id, ok: false, message })
    }
  })()
}
