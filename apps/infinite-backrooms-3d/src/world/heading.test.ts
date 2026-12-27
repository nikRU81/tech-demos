import { describe, expect, test } from 'bun:test'
import { cellIndex, isWalkable } from './cells'
import { CELL_SIZE, CHUNK_CELLS } from './constants'
import { generateChunk, spawnCell } from './generate'
import { cameraForward, wishMove } from './heading'
import { spawnPose } from './spawn'
import type { CellKind } from './types'

function longestOpenYaw(
  cells: readonly CellKind[],
  lx: number,
  lz: number,
): number {
  const dirs = [
    { dx: 0, dz: -1, yaw: 0 },
    { dx: 1, dz: 0, yaw: -Math.PI / 2 },
    { dx: 0, dz: 1, yaw: Math.PI },
    { dx: -1, dz: 0, yaw: Math.PI / 2 },
  ]
  let bestYaw = 0
  let bestScore = -1
  for (const dir of dirs) {
    const first = cells[cellIndex(lx + dir.dx, lz + dir.dz)]
    if (!first || !isWalkable(first)) {
      continue
    }
    let n = 0
    let x = lx + dir.dx
    let z = lz + dir.dz
    while (x >= 0 && z >= 0 && x < CHUNK_CELLS && z < CHUNK_CELLS) {
      const kind = cells[cellIndex(x, z)]
      if (!kind || !isWalkable(kind)) {
        break
      }
      n += 1
      x += dir.dx
      z += dir.dz
    }
    const score = n + (first === 'floor' || first === 'alcove' ? 4 : 0)
    if (score > bestScore) {
      bestScore = score
      bestYaw = dir.yaw
    }
  }
  return bestYaw
}

describe('heading', () => {
  test('forward wish matches camera look at cardinal yaws', () => {
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const wish = wishMove(yaw, 1, 0)
      const look = cameraForward(yaw)
      expect(wish.dx).toBeCloseTo(look.x, 6)
      expect(wish.dz).toBeCloseTo(look.z, 6)
    }
  })

  test('strafe wish matches camera right at cardinal yaws', () => {
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const wish = wishMove(yaw, 0, 1)
      const look = cameraForward(yaw)
      expect(wish.dx).toBeCloseTo(-look.z, 6)
      expect(wish.dz).toBeCloseTo(look.x, 6)
    }
  })

  test('spawn faces the longest open corridor along the camera look', () => {
    for (const sector of [0, 1, 2]) {
      const plan = generateChunk('1986', 'office-1986', { cx: 0, cz: 0 }, sector)
      const cell = spawnCell('1986', 'office-1986', sector)
      const pose = spawnPose('1986', 'office-1986', sector)
      const look = cameraForward(pose.yaw)
      const expectedYaw = longestOpenYaw(plan.cells, cell.lx, cell.lz)
      const expected = cameraForward(expectedYaw)
      expect(look.x).toBeCloseTo(expected.x, 6)
      expect(look.z).toBeCloseTo(expected.z, 6)
      const ahead = plan.cells[
        cellIndex(
          Math.round((pose.x + look.x * CELL_SIZE) / CELL_SIZE - 0.5),
          Math.round((pose.z + look.z * CELL_SIZE) / CELL_SIZE - 0.5),
        )
      ]
      expect(ahead).toBeDefined()
      expect(isWalkable(ahead ?? 'wall')).toBe(true)
    }
  })
})
