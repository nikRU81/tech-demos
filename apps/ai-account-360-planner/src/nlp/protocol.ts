export type EmbedRequest = {
  type: "embed"
  texts: string[]
}

export type TranscribeRequest = {
  type: "transcribe"
  audio: Float32Array
}

export type WorkerRequest = EmbedRequest | TranscribeRequest

export type WorkerProgress = {
  type: "progress"
  message: string
}

export type EmbedResult = {
  type: "embed-result"
  vectors: number[][]
  model: string
}

export type TranscribeResult = {
  type: "transcribe-result"
  text: string
  model: string
}

export type WorkerError = {
  type: "error"
  message: string
}

export type WorkerResponse = WorkerProgress | EmbedResult | TranscribeResult | WorkerError
