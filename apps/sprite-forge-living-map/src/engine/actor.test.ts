import { expect, test } from 'bun:test'
import { createActor, directionFromVector, stepActor } from './actor'
import type { ActorAtlas } from './atlas'

const atlas: ActorAtlas = {
  frameWidth: 34,
  frameHeight: 58,
  anchor: [17, 50],
  directions: ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw'],
  idle: { frames: 4, ticks: [34, 5, 30, 5], columns: [0, 1, 2, 3] },
  walk: { frames: 8, ticks: [5, 5, 5, 5, 5, 5, 5, 5], columns: [4, 5, 6, 7, 8, 9, 10, 11] },
  scale: 3,
}

test('direction follows the eight compass sides', () => {
  expect(directionFromVector(0, 1)).toBe('s')
  expect(directionFromVector(1, 0)).toBe('e')
  expect(directionFromVector(0, -1)).toBe('n')
  expect(directionFromVector(-1, 0)).toBe('w')
  expect(directionFromVector(1, 1)).toBe('se')
})

test('walk starts and idle resumes when input stops', () => {
  const start = createActor(100, 400)
  const walked = stepActor(start, { dx: 1, dy: 0 }, atlas, 1 / 60, { w: 1280, h: 720 })
  expect(walked.mode).toBe('walk')
  expect(walked.direction).toBe('e')
  expect(walked.x).toBeGreaterThan(start.x)
  const idle = stepActor(walked, { dx: 0, dy: 0 }, atlas, 1 / 60, { w: 1280, h: 720 })
  expect(idle.mode).toBe('idle')
})
