export const sampleRate: 24000
export class KantiError extends Error {
  readonly code: "TEXT" | "SEED" | "WORKER" | "SYNTHESIS" | "GESTURE" | "AUDIO"
  constructor(code: KantiError["code"], message: string)
}
export function stream(text: string, onSamples: (part: Int16Array) => void, seed?: number): Promise<void>
export function say(text: string, seed?: number): Promise<Int16Array>
export function speak(text: string, seed?: number): Promise<void>
export function wav(samples: Int16Array): Uint8Array
