import { describe, expect, test } from 'bun:test'
import { Box3, DataTexture, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three'
import { createStack } from '../src/scene/starship/stack'
import { createTrain } from '../src/scene/starship/payload'
import { steamTexture } from '../src/kit/steam'

const bounds = (part: Object3D) => new Box3().setFromObject(part, true)

describe('V3 artwork in metres', () => {
  const { ship, booster, pose } = createStack(31)
  test('shell sizes agree with vehicle summary and stage origins meet', () => {
    const upper = bounds(ship.children[0])
    const base = bounds(booster.children[0])
    expect(upper.max.y).toBeCloseTo(52.1, 2)
    expect(upper.max.x - upper.min.x).toBeCloseTo(9, 2)
    expect(base.max.x - base.min.x).toBeCloseTo(9, 2)
    expect(bounds(booster).max.y).toBeCloseTo(72.3, 2)
    expect(upper.max.y + bounds(booster).max.y).toBeCloseTo(124.4, 2)
  })

  test('two swept forward tips above the hatch and a wider, lower aft pair', () => {
    pose(0, 0, 0, 0, 0)
    ship.updateMatrixWorld(true)
    const tips: Box3[] = []
    ship.traverse((obj) => {
      if (obj instanceof Mesh && obj.geometry.type === 'ExtrudeGeometry') tips.push(bounds(obj))
    })
    expect(tips).toHaveLength(4)
    tips.sort((a, b) => a.max.y - b.max.y)
    for (const tip of tips.slice(0, 2)) {
      expect(Math.max(-tip.min.x, tip.max.x)).toBeCloseTo(8.5, 0)
      expect(tip.max.y).toBeCloseTo(15, 0)
      expect(tip.min.y).toBeGreaterThan(0)
    }
    for (const tip of tips.slice(2)) {
      expect(tip.min.y).toBeCloseTo(42.4, 0)
      expect(tip.max.y).toBeCloseTo(48.6, 0)
      expect(Math.max(-tip.min.x, tip.max.x)).toBeCloseTo(7.4, 0)
      expect(tip.max.z).toBeGreaterThan(1)
    }
    expect(bounds(ship).getSize(new Vector3()).x).toBeCloseTo(17, 0)
    pose(0, 0, 1, 0, 0)
    expect(bounds(ship).getSize(new Vector3()).x).toBeLessThan(14)
    pose(0, 0, 0, 0, 0)
  })

  test('tiles wrap further around the nose than around the cylinder', () => {
    const shell = ship.getObjectByName('shell')
    if (
      !(shell instanceof Mesh) ||
      !(shell.material instanceof MeshStandardMaterial) ||
      !(shell.material.map instanceof DataTexture)
    )
      throw new Error('Missing heat shield texture')
    const { position, uv } = shell.geometry.attributes
    const { data, width, height } = shell.material.map.image
    if (!data) throw new Error('Empty heat shield texture')
    const row = width * Math.floor(height / 2) * 4
    expect(data[row]).toBeLessThan(data[row + 2 * width])
    const tilesAt = (low: number, high: number) => {
      const angles = []
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) < low || position.getY(i) > high) continue
        if (uv.getX(i) > 0.25 && uv.getX(i) < 0.75) continue
        angles.push((Math.atan2(Math.abs(position.getX(i)), -position.getZ(i)) * 180) / Math.PI)
      }
      return Math.max(...angles)
    }
    expect(tilesAt(35, 36.5)).toBeGreaterThan(101)
    expect(tilesAt(35, 36.5)).toBeLessThan(109)
    expect(tilesAt(42, 47)).toBeGreaterThan(123)
  })

  test('folded payload clears the actual upper and lower edges of the slot', () => {
    const train = createTrain()
    train.pose(0, 1, 0, 1.55)
    const pack = bounds(train.root)
    expect(pack.min.y).toBeGreaterThan(35.3)
    expect(pack.max.y).toBeLessThan(36.2)
    expect(pack.min.z).toBeLessThan(4.5)
    train.pose(1, 1, 1, 1.55)
    expect(bounds(train.root).min.z).toBeGreaterThan(4.5)
  })

  test('the public steam atlas has nine isolated cells, each opaque in the centre', () => {
    const map = steamTexture()
    const { data, width, height } = map.image
    expect(width).toEqual(height)
    const size = width / 3
    for (let k = 0; k < 9; k++) {
      const start = (k % 3) * size + Math.floor(k / 3) * size * width
      expect(data[start * 4 + 3]).toBe(0)
      expect(data[(start + (size / 2) * (1 + width)) * 4 + 3]).toBeGreaterThan(145)
    }
    map.dispose()
  })
})
