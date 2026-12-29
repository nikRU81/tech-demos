import { describe, expect, test } from 'bun:test'
import { Mesh, BoxGeometry, MeshBasicMaterial } from 'three'
import { applyPartTransform } from '../clayScene.ts'
import type { ClayPart } from '../types.ts'

describe('clayScene transforms', () => {
  test('keeps a flat table scale after squash', () => {
    const mesh = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial())
    const part: ClayPart = {
      id: 'table',
      name: 'Стол',
      kind: 'box',
      color: 0xc48a58,
      position: { x: 0, y: 0.02, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 2.6, y: 0.28, z: 1.7 },
      squish: 1,
      size: 0.42,
    }
    applyPartTransform(mesh, part)
    expect(mesh.scale.x).toBeCloseTo(2.6)
    expect(mesh.scale.y).toBeCloseTo(0.28)
    expect(mesh.scale.z).toBeCloseTo(1.7)
  })
})
