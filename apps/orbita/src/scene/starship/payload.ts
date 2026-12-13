import { hatch } from './dimensions'
import {
  BoxGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Matrix4,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const capacity = 26
const span = 1.83
const pivot = 2.08

function busGeometry() {
  const blocks: BoxGeometry[] = []
  function part(x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
    const block = new BoxGeometry(w, h, d)
    block.translate(x, y, z)
    const paint = new Color(tint)
    const colors = new Float32Array(block.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) paint.toArray(colors, i)
    block.setAttribute('color', new Float32BufferAttribute(colors, 3))
    blocks.push(block)
  }
  part(0, -0.015, 0, 4.16, 0.35, 2.29, 0x8793a2)
  part(0, 0.17, 0, 3.89, 0.046, 2.08, 0xe1e5ed)
  part(0, 0.214, 0, 0.42, 0.077, 2.23, 0xb39762)
  part(0, 0, 1.15, 4, 0.25, 0.05, 0x313c4c)
  for (const side of [-1, 1]) {
    part(side * 1.02, -0.22, 0, 1.95, 0.1, 2.18, 0xdbdfe1)
    part(side * 1.04, 0, 1.18, 1.65, 0.12, 0.04, 0xd8ac62)
    part(side * 2.045, 0.09, 0, 0.13, 0.42, 2.34, 0xc8cfd4)
    for (const z of [-0.79, 0.79]) {
      part(side * 2.08, 0.235, z, 0.15, 0.13, 0.24, 0x725536)
    }
  }
  return mergeGeometries(blocks)
}

function solarMaterial() {
  const size = 128
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; ++y) {
    for (let x = 0; x < size; ++x) {
      const index = 4 * (x + size * y)
      const edge = x < 2 || y < 2 || x >= size - 2 || y >= size - 2
      const rail = x % 32 === 0 || y % 32 === 0
      const gap = x % 8 === 0 || y % 8 === 0
      const blue = 157 + Math.floor(y / 8) * 2 + Math.floor(x / 16)
      data[index] = edge ? 175 : rail ? 99 : gap ? 15 : 23
      data[index + 1] = edge ? 186 : rail ? 143 : gap ? 43 : 85
      data[index + 2] = edge ? 202 : rail ? 198 : gap ? 83 : blue
      data[index + 3] = 255
    }
  }
  const map = new DataTexture(data, size, size)
  map.colorSpace = SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.needsUpdate = true
  return new MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0x8598b7,
    roughness: 0.37,
    metalness: 0.28,
  })
}

export function createTrain() {
  const root = new Group()
  root.name = 'Starlink V3'
  const buses = new InstancedMesh(
    busGeometry(),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.34 }),
    capacity,
  )
  const panels = new InstancedMesh(new BoxGeometry(span, 0.074, 2.01), solarMaterial(), capacity * 4)
  for (const batch of [buses, panels]) {
    batch.count = 0
    batch.instanceMatrix.setUsage(DynamicDrawUsage)
    batch.frustumCulled = false
    root.add(batch)
  }
  const rotation = new Euler()
  const bus = new Matrix4()
  const leaf = new Matrix4()
  function panel(index: number, side: number, x: number, y: number, angle: number) {
    leaf.makeRotationZ(side * angle)
    leaf.setPosition(side * (x + span * 0.5 * Math.cos(angle)), y + span * 0.5 * Math.sin(angle), 0)
    panels.setMatrixAt(index, leaf.premultiply(bus))
  }
  function pose(time: number, released: number, age: number, interval: number) {
    const count = MathUtils.clamp(Math.floor(released), 0, capacity)
    root.visible = count > 0
    buses.count = count
    panels.count = count * 4
    buses.boundingBox = panels.boundingBox = null
    for (let i = 0; i < count; ++i) {
      const elapsed = Math.max(0, age - i * interval)
      const clear = Math.max(0, elapsed - 0.65)
      const drift = clear - 1 + Math.exp(-clear)
      const trim = MathUtils.smoothstep(clear, 0, 3.2)
      const phase = i * 2.4 + time * 0.19
      rotation.set(
        trim * (0.53 + Math.sin(phase) * 0.15),
        trim * (0.23 + Math.cos(phase) * 0.09),
        trim * Math.cos(phase * 0.7) * 0.13,
      )
      bus.makeRotationFromEuler(rotation)
      bus.setPosition(
        drift * (0.51 + Math.sin(i * 0.41) * 0.07),
        hatch.center - 0.085 + drift * (0.35 + Math.cos(i * 0.56) * 0.06),
        3.32 + elapsed * 4.6,
      )
      buses.setMatrixAt(i, bus)

      const inner = Math.PI * (1 - MathUtils.smoothstep(clear, 0.1, 2.65))
      const fold = 1 - MathUtils.smoothstep(clear, 0.38, 3.1)
      const elbowX = pivot + span * Math.cos(inner)
      const elbowY = 0.3 + span * Math.sin(inner) + fold * 0.12
      for (let j = 0; j < 2; ++j) {
        const side = j === 0 ? -1 : 1
        const first = i * 4 + j * 2
        panel(first, side, pivot, 0.3, inner)
        panel(first + 1, side, elbowX, elbowY, inner - fold * Math.PI)
      }
    }
    if (count) {
      buses.instanceMatrix.needsUpdate = true
      panels.instanceMatrix.needsUpdate = true
    }
  }
  pose(0, 0, 0, 1)
  return { root, pose }
}
