import {
  cellAabb,
  cellCenter,
  cellIndex,
  inChunk,
  isWalkable,
} from './cells'
import { CEILING_HEIGHT, CELL_SIZE, CHUNK_CELLS } from './constants'
import { hallChance } from './presets'
import { hash01, mulberry32, worldHash } from './rng'
import type {
  CellKind,
  ChunkCoord,
  ChunkPlan,
  Interactable,
  LightSpec,
  PresetId,
  WorldQuery,
  WorldSeed,
} from './types'

function corridorX(query: WorldQuery, cx: number): number {
  return 2 + (worldHash(query.seed, query.preset, query.sector, 'cx', cx, 0) % 4)
}

function corridorZ(query: WorldQuery, cz: number): number {
  return 2 + (worldHash(query.seed, query.preset, query.sector, 'cz', 0, cz) % 4)
}

function edgeOpenings(
  query: WorldQuery,
  axis: 'x' | 'z',
  a: number,
  b: number,
): number[] {
  const h = worldHash(query.seed, query.preset, query.sector, `edge-${axis}`, a, b)
  const first = 1 + (h % 6)
  const second = 1 + ((h >>> 8) % 6)
  if (first === second) {
    return [first]
  }
  return first < second ? [first, second] : [second, first]
}

function carve(cells: CellKind[], lx: number, lz: number, kind: CellKind = 'floor'): void {
  if (!inChunk(lx, lz)) {
    return
  }
  const i = cellIndex(lx, lz)
  const current = cells[i]
  if (current === 'wall' || kind !== 'floor') {
    cells[i] = kind
  }
}

function carveLine(
  cells: CellKind[],
  x0: number,
  z0: number,
  x1: number,
  z1: number,
): void {
  let x = x0
  let z = z0
  carve(cells, x, z)
  while (x !== x1) {
    x += x < x1 ? 1 : -1
    carve(cells, x, z)
  }
  while (z !== z1) {
    z += z < z1 ? 1 : -1
    carve(cells, x, z)
  }
}

function maybeHall(
  cells: CellKind[],
  rng: () => number,
  chance: number,
  avoidX: number,
  avoidZ: number,
): void {
  if (rng() > chance) {
    return
  }
  const hx = 1 + Math.floor(rng() * 4)
  const hz = 1 + Math.floor(rng() * 4)
  for (let lz = hz; lz < hz + 3; lz += 1) {
    for (let lx = hx; lx < hx + 3; lx += 1) {
      carve(cells, lx, lz)
    }
  }
  if (hx + 1 !== avoidX || hz + 1 !== avoidZ) {
    if (rng() > 0.35) {
      carve(cells, hx + 1, hz + 1, 'column')
    }
  }
}

function placeDoorsAndAlcoves(cells: CellKind[], rng: () => number): void {
  for (let lz = 1; lz < CHUNK_CELLS - 1; lz += 1) {
    for (let lx = 1; lx < CHUNK_CELLS - 1; lx += 1) {
      const i = cellIndex(lx, lz)
      if (cells[i] !== 'floor') {
        continue
      }
      const n = isWalkable(cells[cellIndex(lx, lz - 1)] ?? 'wall')
      const s = isWalkable(cells[cellIndex(lx, lz + 1)] ?? 'wall')
      const w = isWalkable(cells[cellIndex(lx - 1, lz)] ?? 'wall')
      const e = isWalkable(cells[cellIndex(lx + 1, lz)] ?? 'wall')
      const open = Number(n) + Number(s) + Number(w) + Number(e)
      if (open === 2 && ((n && s) || (w && e)) && rng() < 0.16) {
        cells[i] = 'door'
      }
    }
  }

  for (let lz = 1; lz < CHUNK_CELLS - 1; lz += 1) {
    for (let lx = 1; lx < CHUNK_CELLS - 1; lx += 1) {
      if (cells[cellIndex(lx, lz)] !== 'wall' || rng() > 0.08) {
        continue
      }
      const neighbors: Array<[number, number]> = [
        [lx, lz - 1],
        [lx, lz + 1],
        [lx - 1, lz],
        [lx + 1, lz],
      ]
      const openNeighbor = neighbors.some(([nx, nz]) => {
        if (!inChunk(nx, nz)) {
          return false
        }
        return isWalkable(cells[cellIndex(nx, nz)] ?? 'wall')
      })
      if (openNeighbor) {
        cells[cellIndex(lx, lz)] = 'alcove'
      }
    }
  }
}

function featureCell(
  cells: CellKind[],
  rng: () => number,
  kind: CellKind,
): { lx: number; lz: number } | null {
  const candidates: Array<{ lx: number; lz: number }> = []
  for (let lz = 1; lz < CHUNK_CELLS - 1; lz += 1) {
    for (let lx = 1; lx < CHUNK_CELLS - 1; lx += 1) {
      if (cells[cellIndex(lx, lz)] === 'floor') {
        candidates.push({ lx, lz })
      }
    }
  }
  if (candidates.length === 0) {
    return null
  }
  const pick = candidates[Math.floor(rng() * candidates.length)]
  if (!pick) {
    return null
  }
  cells[cellIndex(pick.lx, pick.lz)] = kind
  return pick
}

function wallYaw(cells: CellKind[], lx: number, lz: number): number {
  if (inChunk(lx, lz - 1) && cells[cellIndex(lx, lz - 1)] === 'wall') {
    return Math.PI
  }
  if (inChunk(lx, lz + 1) && cells[cellIndex(lx, lz + 1)] === 'wall') {
    return 0
  }
  if (inChunk(lx - 1, lz) && cells[cellIndex(lx - 1, lz)] === 'wall') {
    return Math.PI / 2
  }
  return -Math.PI / 2
}

export function generateChunk(
  seed: WorldSeed,
  preset: PresetId,
  coord: ChunkCoord,
  sector = 0,
): ChunkPlan {
  const query: WorldQuery = { seed, preset, sector }
  const rng = mulberry32(
    worldHash(seed, preset, sector, 'chunk', coord.cx, coord.cz),
  )
  const cells: CellKind[] = Array.from({ length: CHUNK_CELLS * CHUNK_CELLS }, () => 'wall')
  const midX = corridorX(query, coord.cx)
  const midZ = corridorZ(query, coord.cz)

  for (let i = 0; i < CHUNK_CELLS; i += 1) {
    carve(cells, i, midZ)
    carve(cells, midX, i)
  }

  const north = edgeOpenings(query, 'z', coord.cx, coord.cz)
  const south = edgeOpenings(query, 'z', coord.cx, coord.cz + 1)
  const west = edgeOpenings(query, 'x', coord.cx, coord.cz)
  const east = edgeOpenings(query, 'x', coord.cx + 1, coord.cz)

  for (const lx of north) {
    carve(cells, lx, 0)
    carveLine(cells, lx, 0, lx, midZ)
  }
  for (const lx of south) {
    carve(cells, lx, CHUNK_CELLS - 1)
    carveLine(cells, lx, CHUNK_CELLS - 1, lx, midZ)
  }
  for (const lz of west) {
    carve(cells, 0, lz)
    carveLine(cells, 0, lz, midX, lz)
  }
  for (const lz of east) {
    carve(cells, CHUNK_CELLS - 1, lz)
    carveLine(cells, CHUNK_CELLS - 1, lz, midX, lz)
  }

  maybeHall(cells, rng, hallChance(preset), midX, midZ)
  placeDoorsAndAlcoves(cells, rng)

  if (coord.cx === 0 && coord.cz === 0) {
    carve(cells, midX, midZ, 'floor')
    carve(cells, midX, Math.max(0, midZ - 1), 'floor')
    carve(cells, midX, Math.min(CHUNK_CELLS - 1, midZ + 1), 'floor')
    carve(cells, Math.max(0, midX - 1), midZ, 'floor')
    carve(cells, Math.min(CHUNK_CELLS - 1, midX + 1), midZ, 'floor')
  }

  const chunkRoll = rng()
  if (chunkRoll < 0.18) {
    featureCell(cells, rng, 'exit')
  } else if (chunkRoll < 0.34) {
    featureCell(cells, rng, 'breaker')
  } else if (chunkRoll < 0.48) {
    featureCell(cells, rng, 'switch')
  }

  if (coord.cx === 0 && coord.cz === 0) {
    cells[cellIndex(midX, midZ)] = 'floor'
    for (let d = 1; d <= 3; d += 1) {
      if (inChunk(midX, midZ - d)) {
        cells[cellIndex(midX, midZ - d)] = 'floor'
      }
      if (inChunk(midX, midZ + d)) {
        cells[cellIndex(midX, midZ + d)] = 'floor'
      }
      if (inChunk(midX - d, midZ)) {
        cells[cellIndex(midX - d, midZ)] = 'floor'
      }
      if (inChunk(midX + d, midZ)) {
        cells[cellIndex(midX + d, midZ)] = 'floor'
      }
    }
  }

  const walls = []
  const lights: LightSpec[] = []
  const interactables: Interactable[] = []

  for (let lz = 0; lz < CHUNK_CELLS; lz += 1) {
    for (let lx = 0; lx < CHUNK_CELLS; lx += 1) {
      const kind = cells[cellIndex(lx, lz)] ?? 'wall'
      if (kind === 'wall') {
        walls.push(cellAabb(coord, lx, lz))
      } else if (kind === 'column') {
        walls.push(cellAabb(coord, lx, lz, CELL_SIZE * 0.28))
      }

      const walkable = isWalkable(kind)
      if (walkable && (lx + lz + coord.cx + coord.cz) % 3 === 0) {
        const center = cellCenter(coord, lx, lz)
        lights.push({
          id: `${sector}:${coord.cx}:${coord.cz}:${lx}:${lz}`,
          x: center.x,
          y: CEILING_HEIGHT - 0.04,
          z: center.z,
          warmth: 0.55 + hash01(worldHash(seed, preset, sector, 'warm', lx + coord.cx * 8, lz + coord.cz * 8)) * 0.4,
        })
      }

      switch (kind) {
        case 'exit':
        case 'breaker':
        case 'switch': {
          const center = cellCenter(coord, lx, lz)
          interactables.push({
            id: `${kind}:${sector}:${coord.cx}:${coord.cz}:${lx}:${lz}`,
            kind,
            x: center.x,
            z: center.z,
            yaw: wallYaw(cells, lx, lz),
          })
          break
        }
        case 'floor':
        case 'wall':
        case 'column':
        case 'door':
        case 'alcove':
          break
        default: {
          const exhaustive: never = kind
          throw new Error(String(exhaustive))
        }
      }
    }
  }

  if (lights.length === 0) {
    const center = cellCenter(coord, midX, midZ)
    lights.push({
      id: `${sector}:${coord.cx}:${coord.cz}:fallback`,
      x: center.x,
      y: CEILING_HEIGHT - 0.04,
      z: center.z,
      warmth: 0.7,
    })
  }

  return {
    coord,
    sector,
    cells,
    walls,
    lights,
    interactables,
  }
}

export function spawnCell(seed: WorldSeed, preset: PresetId, sector = 0): {
  lx: number
  lz: number
} {
  const query: WorldQuery = { seed, preset, sector }
  return { lx: corridorX(query, 0), lz: corridorZ(query, 0) }
}
