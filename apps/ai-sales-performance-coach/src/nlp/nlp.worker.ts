/// <reference lib="webworker" />
import { pipeline, env } from "@huggingface/transformers"
import type { WorkerRequest, WorkerResponse } from "./protocol"

env.allowLocalModels = false

type FeatureExtractor = (
  texts: string | string[],
  options: { pooling: "mean"; normalize: boolean },
) => Promise<{ tolist: () => number[][] | number[] }>

type Transcriber = (
  audio: Float32Array,
  options: { language: string; task: string },
) => Promise<{ text: string }>

let extractor: FeatureExtractor | null = null
let transcriber: Transcriber | null = null
let embedEngine: "embeddings" | "bm25" = "bm25"
let loadError = ""

async function ensureExtractor(): Promise<void> {
  if (extractor) return
  if (loadError) return
  try {
    extractor = (await pipeline(
      "feature-extraction",
      "Xenova/paraphrase-multilingual-MiniLM-L12-v2",
    )) as unknown as FeatureExtractor
    embedEngine = "embeddings"
  } catch (error) {
    embedEngine = "bm25"
    loadError = error instanceof Error ? error.message : "модель эмбеддингов недоступна"
  }
}

async function ensureTranscriber(): Promise<boolean> {
  if (transcriber) return true
  try {
    transcriber = (await pipeline("automatic-speech-recognition", "Xenova/whisper-tiny")) as unknown as Transcriber
    return true
  } catch {
    return false
  }
}

function post(message: WorkerResponse): void {
  self.postMessage(message)
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data
  try {
    if (request.type === "status") {
      await ensureExtractor()
      post({
        type: "ready",
        id: request.id,
        engine: embedEngine,
        detail: embedEngine === "embeddings" ? "MiniLM multilingual" : loadError || "BM25",
      })
      return
    }
    if (request.type === "embed") {
      await ensureExtractor()
      if (!extractor) {
        post({ type: "embed", id: request.id, vectors: [], engine: "bm25" })
        return
      }
      const output = await extractor(request.texts, { pooling: "mean", normalize: true })
      const listed = output.tolist()
      const vectors = Array.isArray(listed[0]) ? (listed as number[][]) : [listed as number[]]
      post({ type: "embed", id: request.id, vectors, engine: "embeddings" })
      return
    }
    if (request.type === "transcribe") {
      const ok = await ensureTranscriber()
      if (!ok || !transcriber) {
        post({ type: "transcribe", id: request.id, text: "", engine: "unavailable" })
        return
      }
      const result = await transcriber(request.audio, { language: "russian", task: "transcribe" })
      post({ type: "transcribe", id: request.id, text: result.text.trim(), engine: "whisper" })
    }
  } catch (error) {
    post({
      type: "error",
      id: request.id,
      message: error instanceof Error ? error.message : "ошибка worker",
    })
  }
}
