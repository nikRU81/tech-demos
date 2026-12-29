export type EmbedRequest = {
  type: "embed"
  id: string
  texts: string[]
}

export type TranscribeRequest = {
  type: "transcribe"
  id: string
  audio: Float32Array
}

export type WorkerRequest = EmbedRequest | TranscribeRequest | { type: "status"; id: string }

export type WorkerResponse =
  | { type: "ready"; id: string; engine: "embeddings" | "bm25"; detail: string }
  | { type: "embed"; id: string; vectors: number[][]; engine: "embeddings" | "bm25" }
  | { type: "transcribe"; id: string; text: string; engine: "whisper" | "unavailable" }
  | { type: "error"; id: string; message: string }
