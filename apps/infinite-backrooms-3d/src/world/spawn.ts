import { cellCenter, cellIndex, isWalkable } from './cells'
import { CHUNK_CELLS } from './constants'
import { generateChunk, spawnCell } from './generate'
import type { CellKind, PlayerPose, PresetId, WorldSeed } from './types'

function rayLength(
  cells: readonly CellKind[],
  lx: number,
  lz: number,
  dx: number,
  dz: number,
): number {
  let n = 0
  let x = lx + dx
  let z = lz + dz
  while (x >= 0 && z >= 0 && x < CHUNK_CELLS && z < CHUNK_CELLS) {
    const kind = cells[cellIndex(x, z)]
    if (!kind || !isWalkable(kind)) {
      break
    }
    n += 1
    x += dx
    z += dz
  }
  return n
}

export function spawnPose(
  seed: WorldSeed,
  preset: PresetId,
  sector = 0,
): PlayerPose {
  const plan = generateChunk(seed, preset, { cx: 0, cz: 0 }, sector)
  const cell = spawnCell(seed, preset, sector)
  const center = cellCenter(plan.coord, cell.lx, cell.lz)
  const dirs: Array<{ dx: number; dz: number; yaw: number }> = [
    { dx: 0, dz: -1, yaw: 0 },
    { dx: 1, dz: 0, yaw: Math.PI / 2 },
    { dx: 0, dz: 1, yaw: Math.PI },
    { dx: -1, dz: 0, yaw: -Math.PI / 2 },
  ]
  let best = dirs[0]
  let bestLen = -1
  for (const dir of dirs) {
    const first = plan.cells[cellIndex(cell.lx + dir.dx, cell.lz + dir.dz)]
    if (!first || !isWalkable(first)) {
      continue
    }
    const len = rayLength(plan.cells, cell.lx, cell.lz, dir.dx, dir.dz)
    const clearBonus = first === 'floor' || first === 'alcove' ? 4 : 0
    const score = len + clearBonus
    if (score > bestLen) {
      bestLen = score
      best = dir
    }
  }
  return {
    x: center.x,
    z: center.z,
    yaw: best?.yaw ?? 0,
    pitch: 0,
  }
}
