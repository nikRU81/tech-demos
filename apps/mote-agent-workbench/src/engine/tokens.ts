export function tokenCount(text: string): number {
  return Math.ceil(text.length / 4)
}

export function fnv1a(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export const OUTPUT_CAP = 8000
export const OUTPUT_LINES = 300
export const BODY_IN_PROMPT = 4000
export const USER_WINDOW = 2000
export const LEARN_AFTER = 8
export const RECALL_LIMIT = 5
export const RECALL_WIDTH = 1200
export const HEAD_CHARS = 400
export const BEFORE = 2
export const AFTER = 6
