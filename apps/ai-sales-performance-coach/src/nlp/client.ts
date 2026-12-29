import type { WorkerRequest, WorkerResponse } from "./protocol"

type Pending = {
  resolve: (value: WorkerResponse) => void
  reject: (error: Error) => void
}

let worker: Worker | null = null
const pending = new Map<string, Pending>()
let seq = 0

function nextId(): string {
  seq += 1
  return `nlp-${seq}`
}

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./nlp.worker.ts", import.meta.url), { type: "module" })
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const waiter = pending.get(event.data.id)
      if (!waiter) return
      pending.delete(event.data.id)
      if (event.data.type === "error") waiter.reject(new Error(event.data.message))
      else waiter.resolve(event.data)
    }
    worker.onerror = (event) => {
      for (const waiter of pending.values()) waiter.reject(new Error(event.message))
      pending.clear()
    }
  }
  return worker
}

function send(request: WorkerRequest): Promise<WorkerResponse> {
  return new Promise((resolve, reject) => {
    pending.set(request.id, { resolve, reject })
    getWorker().postMessage(request)
  })
}

export async function loadNlpEngine(): Promise<{ engine: "embeddings" | "bm25"; detail: string }> {
  try {
    const response = await send({ type: "status", id: nextId() })
    if (response.type !== "ready") return { engine: "bm25", detail: "BM25" }
    return { engine: response.engine, detail: response.detail }
  } catch (error) {
    return { engine: "bm25", detail: error instanceof Error ? error.message : "BM25" }
  }
}

export async function embedTexts(texts: string[]): Promise<{ vectors: number[][]; engine: "embeddings" | "bm25" }> {
  try {
    const response = await send({ type: "embed", id: nextId(), texts })
    if (response.type !== "embed") return { vectors: [], engine: "bm25" }
    return { vectors: response.vectors, engine: response.engine }
  } catch {
    return { vectors: [], engine: "bm25" }
  }
}

export async function transcribeAudio(audio: Float32Array): Promise<{ text: string; engine: "whisper" | "unavailable" }> {
  try {
    const response = await send({ type: "transcribe", id: nextId(), audio })
    if (response.type !== "transcribe") return { text: "", engine: "unavailable" }
    return { text: response.text, engine: response.engine }
  } catch {
    return { text: "", engine: "unavailable" }
  }
}

export async function recordMicrophone(seconds = 6): Promise<Float32Array> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const context = new AudioContext()
  const source = context.createMediaStreamSource(stream)
  const processor = context.createScriptProcessor(4096, 1, 1)
  const chunks: Float32Array[] = []
  processor.onaudioprocess = (event) => {
    chunks.push(new Float32Array(event.inputBuffer.getChannelData(0)))
  }
  source.connect(processor)
  processor.connect(context.destination)
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000))
  processor.disconnect()
  source.disconnect()
  stream.getTracks().forEach((track) => track.stop())
  const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const merged = new Float32Array(length)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.length
  }
  const targetRate = 16000
  if (context.sampleRate === targetRate) {
    await context.close()
    return merged
  }
  const ratio = context.sampleRate / targetRate
  const resampled = new Float32Array(Math.floor(merged.length / ratio))
  for (let i = 0; i < resampled.length; i += 1) {
    resampled[i] = merged[Math.floor(i * ratio)] ?? 0
  }
  await context.close()
  return resampled
}
