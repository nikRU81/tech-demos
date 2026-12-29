import { pipeline } from '@huggingface/transformers'

type Extractor = (
  text: string,
  options: { pooling: 'mean'; normalize: boolean },
) => Promise<{ data: Float32Array | number[] }>

let extractor: Extractor | null = null

self.onmessage = async (event: MessageEvent<{ id: number; texts: string[] }>) => {
  const { id, texts } = event.data
  try {
    if (!extractor) {
      extractor = (await pipeline(
        'feature-extraction',
        'Xenova/paraphrase-multilingual-MiniLM-L12-v2',
      )) as unknown as Extractor
    }
    const vectors: number[][] = []
    for (const text of texts) {
      const output = await extractor(text, { pooling: 'mean', normalize: true })
      vectors.push(Array.from(output.data))
    }
    self.postMessage({ id, ok: true, vectors })
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    })
  }
}
