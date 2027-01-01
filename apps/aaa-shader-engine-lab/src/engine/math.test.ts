import { describe, expect, test } from 'bun:test'
import {
  mat4,
  mat4Invert,
  mat4LookAt,
  mat4Mul,
  mat4Perspective,
  transformPoint,
} from './math'

describe('mat4', () => {
  test('identity times a point keeps the point', () => {
    const p = transformPoint(mat4(), [1.5, -2, 4])
    expect(p[0]).toBeCloseTo(1.5)
    expect(p[1]).toBeCloseTo(-2)
    expect(p[2]).toBeCloseTo(4)
  })

  test('invert undoes lookAt translation', () => {
    const view = mat4LookAt([0, 0, 5], [0, 0, 0], [0, 1, 0])
    const inv = mat4Invert(view)
    expect(inv).not.toBeNull()
    const world = transformPoint(inv!, transformPoint(view, [1, 2, 3]))
    expect(world[0]).toBeCloseTo(1, 5)
    expect(world[1]).toBeCloseTo(2, 5)
    expect(world[2]).toBeCloseTo(3, 5)
  })

  test('perspective keeps a point in front of the camera in clip range', () => {
    const proj = mat4Perspective(Math.PI / 3, 16 / 9, 0.1, 100)
    const view = mat4LookAt([0, 0, 4], [0, 0, 0], [0, 1, 0])
    const clip = transformPoint(mat4Mul(proj, view), [0, 0, 0])
    expect(clip[2]).toBeGreaterThan(-1)
    expect(clip[2]).toBeLessThan(1)
  })
})
