import { expect, test } from 'bun:test'
import { APRON, clampWalk, fitMapPane, mapView, stepShard, type Shard } from './world'

test('the map canvas keeps the full map inside the pane', () => {
  const tall = fitMapPane(1080, 900)
  expect(tall.w).toBe(1080)
  expect(tall.h).toBe(607)
  expect(tall.top).toBeGreaterThan(0)
  const view = mapView(1080, 607)
  expect(view.scale).toBe(1080 / 1280)
  expect(view.ox).toBe(0)
})

test('click targets stay on the walkable apron', () => {
  expect(clampWalk(-40, 900)).toEqual({ x: 28, y: 528 })
  expect(clampWalk(2000, 10)).toEqual({ x: 1252, y: 310 })
})

test('debris bounces and settles inside the apron', () => {
  let shard: Shard = {
    x: 800,
    y: 500,
    vx: 420,
    vy: 260,
    spin: 4,
    angle: 0,
    piece: 0,
    settled: false,
  }
  for (let i = 0; i < 240; i += 1) shard = stepShard(shard, 1 / 60)
  expect(shard.x).toBeGreaterThanOrEqual(APRON.left)
  expect(shard.x).toBeLessThanOrEqual(APRON.right)
  expect(shard.y).toBeGreaterThanOrEqual(APRON.top)
  expect(shard.y).toBeLessThanOrEqual(APRON.bottom)
  expect(shard.settled).toBe(true)
  expect(shard.y).toBe(APRON.bottom)
})
