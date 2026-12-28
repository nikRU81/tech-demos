export function hashString(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function mixHash(seed: number, n: number): number {
  let h = seed ^ Math.imul(n | 0, 0x9e3779b9)
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash01(seed: number): number {
  return mixHash(seed, 1) / 4294967296
}

export function worldHash(
  seed: string,
  preset: string,
  sector: number,
  tag: string,
  a: number,
  b: number,
): number {
  return hashString(`${seed}|${preset}|${sector}|${tag}|${a}|${b}`)
}
