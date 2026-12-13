import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { tv } from '../game/platform'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const smooth = T.MathUtils.smoothstep
export const clamp = T.MathUtils.clamp
export const mix = T.MathUtils.lerp

export function cabinBox(w: number, h: number, d: number, segments: number, r: number) {
  if (!tv) return new RoundedBoxGeometry(w, h, d, segments, r)
  const small = Math.max(w, h, d) < 4 ? r < 0.012 : r < 5
  return small ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, r)
}

export function canvasMap(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function disposeTree(root: T.Object3D) {
  const materials = new Set<T.Material>()
  const geometries = new Set<T.BufferGeometry>()
  root.traverse((obj) => {
    if (
      obj instanceof T.Mesh ||
      obj instanceof T.Line ||
      obj instanceof T.Sprite ||
      obj instanceof T.Points
    ) {
      if (!(obj instanceof T.Sprite)) geometries.add(obj.geometry)
      for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(mat)
    }
  })
  for (const g of geometries) g.dispose()
  for (const mat of materials) {
    for (const v of Object.values(mat)) {
      if (v instanceof T.Texture && !v.isRenderTargetTexture) v.dispose()
    }
    mat.dispose()
  }
}

export function randomSeed(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}

// Static fittings share one draw call per finish.
export class Parts {
  parts = new Map<string, T.BufferGeometry[]>()
  add(
    geo: T.BufferGeometry,
    color: T.ColorRepresentation,
    x: number,
    y: number,
    z: number,
    finish = 'metal',
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const g = geo.index ? geo.toNonIndexed() : geo
    if (geo !== g) geo.dispose()
    const c = new T.Color(color)
    const attr = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
    for (let i = 0; i < attr.count; i++) attr.setXYZ(i, c.r, c.g, c.b)
    g.setAttribute('color', attr)
    g.deleteAttribute('uv')
    const list = this.parts.get(finish) ?? []
    list.push(g)
    this.parts.set(finish, list)
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: T.ColorRepresentation,
    finish = 'metal',
    angle = 0,
  ) {
    this.add(new T.BoxGeometry(w, h, d), c, x, y, z, finish, 0, 0, angle)
  }
  rod(
    start: T.Vector3,
    end: T.Vector3,
    radius: number,
    c: T.ColorRepresentation,
    finish = 'metal',
    sides = 8,
  ) {
    const dir = end.clone().sub(start)
    const g = new T.CylinderGeometry(radius, radius, dir.length(), sides)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()))
    this.add(g, c, (start.x + end.x) / 2, (start.y + end.y) / 2, (start.z + end.z) / 2, finish)
  }
  assemble(parent: T.Object3D) {
    for (const [finish, list] of this.parts) {
      const geo = mergeGeometries(list)
      const mat =
        finish === 'lit' || finish === 'lamp'
          ? new T.MeshBasicMaterial({ vertexColors: true })
          : new T.MeshStandardMaterial({
              vertexColors: true,
              roughness: finish === 'rubber' ? 0.85 : 0.43,
              metalness: finish === 'rubber' ? 0.02 : 0.42,
            })
      mat.name = finish
      parent.add(new T.Mesh(geo, mat))
      list.forEach((g) => g.dispose())
    }
    this.parts.clear()
  }
}

export function glowMap() {
  return canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.1, '#ffffffac')
    g.addColorStop(0.36, '#ffffff34')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
