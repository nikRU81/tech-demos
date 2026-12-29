import { env, pipeline } from "@huggingface/transformers"
import type { WorkerRequest, WorkerResponse } from "./protocol"

env.allowLocalModels = false
env.useBrowserCache = true

const EMBED_MODEL = "Xenova/paraphrase-multilingual-MiniLM-L12-v2"
const ASR_MODEL = "Xenova/whisper-tiny"

type FeatureExtractor = (
  texts: string | string[],
  options: { pooling: "mean"; normalize: boolean },
) => Promise<{ tolist: () => number[][] | number[] }>

type Transcriber = (
  audio: Float32Array,
  options: { language: string; task: string; chunk_length_s: number; stride_length_s: number },
) => Promise<{ text: string } | Array<{ text: string }>>

let extractorPromise: Promise<FeatureExtractor> | null = null
let transcriberPromise: Promise<Transcriber> | null = null

function post(message: WorkerResponse) {
  self.postMessage(message)
}

async function getExtractor(): Promise<FeatureExtractor> {
  if (!extractorPromise) {
    post({ type: "progress", message: "Загрузка модели эмбеддингов" })
    extractorPromise = pipeline("feature-extraction", EMBED_MODEL).then((pipe) => pipe as unknown as FeatureExtractor)
  }
  return extractorPromise
}

async function getTranscriber(): Promise<Transcriber> {
  if (!transcriberPromise) {
    post({ type: "progress", message: "Загрузка Whisper" })
    transcriberPromise = pipeline("automatic-speech-recognition", ASR_MODEL).then((pipe) => pipe as unknown as Transcriber)
  }
  return transcriberPromise
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  try {
    const request = event.data
    switch (request.type) {
      case "embed": {
        const extractor = await getExtractor()
        const output = await extractor(request.texts, { pooling: "mean", normalize: true })
        const listed = output.tolist()
        const vectors = Array.isArray(listed[0]) ? (listed as number[][]) : [listed as number[]]
        post({ type: "embed-result", vectors, model: EMBED_MODEL })
        return
      }
      case "transcribe": {
        const transcriber = await getTranscriber()
        const output = await transcriber(request.audio, {
          language: "russian",
          task: "transcribe",
          chunk_length_s: 30,
          stride_length_s: 5,
        })
        const text = Array.isArray(output) ? output.map((item) => item.text).join(" ") : output.text
        post({ type: "transcribe-result", text, model: ASR_MODEL })
        return
      }
      default: {
        const exhaustive: never = request
        throw new Error(`unknown request ${JSON.stringify(exhaustive)}`)
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "worker failed"
    post({ type: "error", message })
  }
}
