import { CELL_SIZE, CHUNK_CELLS, CHUNK_WORLD } from './constants'
import type { CellKind, ChunkCoord } from './types'

export function cellIndex(lx: number, lz: number): number {
  return lz * CHUNK_CELLS + lx
}

export function inChunk(lx: number, lz: number): boolean {
  return lx >= 0 && lz >= 0 && lx < CHUNK_CELLS && lz < CHUNK_CELLS
}

export function isSolid(kind: CellKind): boolean {
  switch (kind) {
    case 'wall':
    case 'column':
      return true
    case 'floor':
    case 'door':
    case 'alcove':
    case 'exit':
    case 'breaker':
    case 'switch':
      return false
    default: {
      const exhaustive: never = kind
      return exhaustive
    }
  }
}

export function isWalkable(kind: CellKind): boolean {
  return !isSolid(kind)
}

export function chunkOrigin(coord: ChunkCoord): { x: number; z: number } {
  return { x: coord.cx * CHUNK_WORLD, z: coord.cz * CHUNK_WORLD }
}

export function cellCenter(
  coord: ChunkCoord,
  lx: number,
  lz: number,
): { x: number; z: number } {
  const origin = chunkOrigin(coord)
  return {
    x: origin.x + (lx + 0.5) * CELL_SIZE,
    z: origin.z + (lz + 0.5) * CELL_SIZE,
  }
}

export function worldToChunk(x: number, z: number): ChunkCoord {
  return {
    cx: Math.floor(x / CHUNK_WORLD),
    cz: Math.floor(z / CHUNK_WORLD),
  }
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx}:${cz}`
}

export function parseChunkKey(key: string): ChunkCoord {
  const split = key.split(':')
  const cx = Number(split[0])
  const cz = Number(split[1])
  return { cx, cz }
}

export function cellAabb(
  coord: ChunkCoord,
  lx: number,
  lz: number,
  inset = 0,
): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const origin = chunkOrigin(coord)
  return {
    minX: origin.x + lx * CELL_SIZE + inset,
    maxX: origin.x + (lx + 1) * CELL_SIZE - inset,
    minZ: origin.z + lz * CELL_SIZE + inset,
    maxZ: origin.z + (lz + 1) * CELL_SIZE - inset,
  }
}
