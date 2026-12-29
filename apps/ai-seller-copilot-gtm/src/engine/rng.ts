export function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export function pick<T>(rng: () => number, items: readonly T[]): T {
  const item = items[Math.floor(rng() * items.length)]
  if (item === undefined) {
    throw new Error('empty pick list')
  }
  return item
}

export function between(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min)
}

export function intBetween(rng: () => number, min: number, max: number): number {
  return Math.floor(between(rng, min, max + 1))
}
