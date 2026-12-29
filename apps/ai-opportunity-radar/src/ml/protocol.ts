export type EmbedRequest =
  | { type: 'load' }
  | { type: 'embed'; requestId: string; texts: string[] }

export type EmbedResponse =
  | { type: 'progress'; detail: string }
  | { type: 'ready'; model: string }
  | { type: 'error'; message: string }
  | { type: 'vectors'; requestId: string; vectors: number[][] }
