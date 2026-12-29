import type { WorkerRequest, WorkerResponse } from "./protocol"

let worker: Worker | null = null

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" })
  }
  return worker
}

function requestWorker<T extends WorkerResponse>(payload: WorkerRequest, ok: T["type"], timeoutMs: number): Promise<T> {
  const instance = getWorker()
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup()
      reject(new Error("model timeout"))
    }, timeoutMs)
    const onMessage = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.type === "progress") return
      cleanup()
      if (event.data.type === "error") {
        reject(new Error(event.data.message))
        return
      }
      if (event.data.type === ok) {
        resolve(event.data as T)
        return
      }
      reject(new Error("unexpected worker reply"))
    }
    const onError = () => {
      cleanup()
      reject(new Error("worker error"))
    }
    const cleanup = () => {
      window.clearTimeout(timer)
      instance.removeEventListener("message", onMessage)
      instance.removeEventListener("error", onError)
    }
    instance.addEventListener("message", onMessage)
    instance.addEventListener("error", onError)
    instance.postMessage(payload)
  })
}

export async function embedTexts(texts: string[]): Promise<{ vectors: number[][]; model: string }> {
  const result = await requestWorker<Extract<WorkerResponse, { type: "embed-result" }>>(
    { type: "embed", texts },
    "embed-result",
    120_000,
  )
  return { vectors: result.vectors, model: result.model }
}

export async function transcribeAudio(audio: Float32Array): Promise<{ text: string; model: string }> {
  const result = await requestWorker<Extract<WorkerResponse, { type: "transcribe-result" }>>(
    { type: "transcribe", audio },
    "transcribe-result",
    180_000,
  )
  return { text: result.text, model: result.model }
}

export async function decodeToMono16k(buffer: ArrayBuffer): Promise<Float32Array> {
  const context = new AudioContext()
  const decoded = await context.decodeAudioData(buffer.slice(0))
  const channel = decoded.numberOfChannels > 1 ? mixdown(decoded) : decoded.getChannelData(0)
  const resampled = resample(channel, decoded.sampleRate, 16_000)
  await context.close()
  return resampled
}

function mixdown(buffer: AudioBuffer): Float32Array {
  const length = buffer.length
  const mixed = new Float32Array(length)
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i += 1) {
      mixed[i] += (data[i] ?? 0) / buffer.numberOfChannels
    }
  }
  return mixed
}

function resample(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return input
  const ratio = fromRate / toRate
  const length = Math.round(input.length / ratio)
  const output = new Float32Array(length)
  for (let i = 0; i < length; i += 1) {
    const position = i * ratio
    const left = Math.floor(position)
    const right = Math.min(left + 1, input.length - 1)
    const frac = position - left
    output[i] = (input[left] ?? 0) * (1 - frac) + (input[right] ?? 0) * frac
  }
  return output
}
