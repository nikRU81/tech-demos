import { describe, expect, test } from 'bun:test'
import { gearMesh, gearPitchRadius, spokedGearMesh, triangleCount } from './mesh'

describe('gearMesh', () => {
  test('pitch radius follows module and tooth count', () => {
    expect(gearPitchRadius({ teeth: 40, module: 0.1, thickness: 0.1, bore: 0.05 })).toBeCloseTo(2)
  })

  test('a gear emits triangles and barycentric corners', () => {
    const mesh = gearMesh({ teeth: 24, module: 0.08, thickness: 0.1, bore: 0.12 })
    expect(triangleCount(mesh)).toBeGreaterThan(24)
    expect(mesh.barycentrics.length).toBe(mesh.positions.length)
    expect(mesh.barycentrics[0]).toBe(1)
    expect(mesh.barycentrics[1]).toBe(0)
    expect(mesh.barycentrics[2]).toBe(0)
  })

  test('a spoked gear keeps barycentric corners and more triangles than a solid gear', () => {
    const spec = { teeth: 24, module: 0.08, thickness: 0.1, bore: 0.12 }
    const solid = gearMesh(spec)
    const spoked = spokedGearMesh(spec, 5)
    expect(triangleCount(spoked)).toBeGreaterThan(triangleCount(solid))
    expect(spoked.barycentrics.length).toBe(spoked.positions.length)
    expect(spoked.barycentrics[0]).toBe(1)
  })
})
