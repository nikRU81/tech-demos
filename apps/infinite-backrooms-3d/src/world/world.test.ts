import { describe, expect, test } from 'bun:test'
import { cellIndex, isWalkable, worldToChunk } from './cells'
import { PLAYER_RADIUS } from './constants'
import {
  circleOverlapsAabb,
  overlapsAny,
  resolveCollision,
  tryMove,
} from './collision'
import { generateChunk, spawnCell } from './generate'
import { spawnPose } from './spawn'
import { desiredChunkKeys, streamDelta } from './stream'
import type { ChunkPlan } from './types'

function planSignature(plan: ChunkPlan): string {
  return JSON.stringify({
    cells: plan.cells,
    walls: plan.walls,
    lights: plan.lights,
    interactables: plan.interactables,
  })
}

describe('world generator', () => {
  test('same seed and coord produce identical ChunkPlan cells and walls', () => {
    const a = generateChunk('alpha-1986', 'office-1986', { cx: 2, cz: -3 }, 0)
    const b = generateChunk('alpha-1986', 'office-1986', { cx: 2, cz: -3 }, 0)
    expect(a.cells).toEqual(b.cells)
    expect(a.walls).toEqual(b.walls)
    expect(planSignature(a)).toBe(planSignature(b))
  })

  test('different seeds usually produce different chunks', () => {
    let diffs = 0
    for (let i = 0; i < 12; i += 1) {
      const left = generateChunk(`seed-a-${i}`, 'office-1986', { cx: i, cz: i - 2 }, 0)
      const right = generateChunk(`seed-b-${i}`, 'office-1986', { cx: i, cz: i - 2 }, 0)
      if (planSignature(left) !== planSignature(right)) {
        diffs += 1
      }
    }
    expect(diffs).toBeGreaterThanOrEqual(9)
  })

  test('spawn cell is passable and player spawn is not inside a wall', () => {
    const seed = 'spawn-check'
    const plan = generateChunk(seed, 'office-1986', { cx: 0, cz: 0 }, 0)
    const cell = spawnCell(seed, 'office-1986', 0)
    const kind = plan.cells[cellIndex(cell.lx, cell.lz)]
    expect(kind).toBeDefined()
    expect(isWalkable(kind ?? 'wall')).toBe(true)
    const pose = spawnPose(seed, 'office-1986', 0)
    expect(overlapsAny(pose.x, pose.z, plan.walls, PLAYER_RADIUS)).toBe(false)
  })

  test('moving into a wall never leaves the player overlapping a wall AABB', () => {
    const plan = generateChunk('collide-1986', 'abandoned-pool', { cx: 0, cz: 0 }, 0)
    const pose = spawnPose('collide-1986', 'abandoned-pool', 0)
    let x = pose.x
    let z = pose.z
    const wall = plan.walls[0]
    expect(wall).toBeDefined()
    if (!wall) {
      return
    }
    const targetX = (wall.minX + wall.maxX) / 2
    const targetZ = (wall.minZ + wall.maxZ) / 2
    for (let step = 0; step < 80; step += 1) {
      const dx = Math.sign(targetX - x) * 0.18
      const dz = Math.sign(targetZ - z) * 0.18
      const next = tryMove(x, z, dx, dz, plan.walls, PLAYER_RADIUS)
      x = next.x
      z = next.z
      expect(overlapsAny(x, z, plan.walls, PLAYER_RADIUS)).toBe(false)
    }

    const pushed = resolveCollision(targetX, targetZ, plan.walls, PLAYER_RADIUS)
    expect(overlapsAny(pushed.x, pushed.z, plan.walls, PLAYER_RADIUS)).toBe(false)
    expect(circleOverlapsAabb(pushed.x, pushed.z, PLAYER_RADIUS, wall)).toBe(false)
  })

  test('chunk streaming keeps a 5x5 window and marks distant keys for disposal', () => {
    const originKeys = desiredChunkKeys(1.6, 1.6)
    expect(originKeys).toHaveLength(25)
    expect(new Set(originKeys).size).toBe(25)
    expect(originKeys).toContain('0:0')
    expect(originKeys).toContain('-2:-2')
    expect(originKeys).toContain('2:2')

    const loaded = new Set(originKeys)
    const farX = 25.6 * 8 + 1
    const farZ = 25.6 * -6 + 1
    const farChunk = worldToChunk(farX, farZ)
    expect(farChunk.cx).toBe(8)
    expect(farChunk.cz).toBe(-6)

    const delta = streamDelta(loaded, farX, farZ)
    expect(delta.dispose.length).toBeGreaterThan(0)
    expect(delta.dispose).toContain('0:0')
    const next = new Set(loaded)
    for (const key of delta.dispose) {
      next.delete(key)
    }
    for (const key of delta.load) {
      next.add(key)
    }
    expect(next.size).toBe(25)
    expect(next.has('0:0')).toBe(false)
    expect(desiredChunkKeys(farX, farZ).every((key) => next.has(key))).toBe(true)
  })
})
