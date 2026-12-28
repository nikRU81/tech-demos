import { chunkKey, parseChunkKey, worldToChunk } from './cells'
import { STREAM_RADIUS } from './constants'
import type { ChunkCoord } from './types'

export function desiredChunkCoords(x: number, z: number): ChunkCoord[] {
  const origin = worldToChunk(x, z)
  const coords: ChunkCoord[] = []
  for (let dz = -STREAM_RADIUS; dz <= STREAM_RADIUS; dz += 1) {
    for (let dx = -STREAM_RADIUS; dx <= STREAM_RADIUS; dx += 1) {
      coords.push({ cx: origin.cx + dx, cz: origin.cz + dz })
    }
  }
  return coords
}

export function desiredChunkKeys(x: number, z: number): string[] {
  return desiredChunkCoords(x, z).map((coord) => chunkKey(coord.cx, coord.cz))
}

export function streamDelta(
  loaded: Iterable<string>,
  x: number,
  z: number,
): { load: string[]; dispose: string[]; keep: string[] } {
  const want = new Set(desiredChunkKeys(x, z))
  const have = new Set(loaded)
  const load: string[] = []
  const dispose: string[] = []
  const keep: string[] = []

  for (const key of want) {
    if (have.has(key)) {
      keep.push(key)
    } else {
      load.push(key)
    }
  }
  for (const key of have) {
    if (!want.has(key)) {
      dispose.push(key)
    }
  }
  return { load, dispose, keep }
}

export function keysToCoords(keys: readonly string[]): ChunkCoord[] {
  return keys.map(parseChunkKey)
}
