import { support } from './dimensions'
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  Quaternion,
  Vector3,
} from 'three'
import { clamp } from '@/kit/math'
import { platform } from '@/kit/finish'
import { radial, Structure, turn } from '@/kit/structures'
import { glowMap } from '../materials'
import { texasCoast } from './texascoast'

const signs = [-1, 1]
const coal = 0x232d35
const frame = 0x505e66
const steel = 0x869298
const zinc = 0xc2c8c7
const oxide = 0xa15331
const gold = 0xffb533
const concrete = 0xa09689
const red = 0xfa3929
const pivotZ = -16
const seat = 5.15
const spread = 0.68
const tip = 27

function tower(s: Structure) {
  const mid = -29
  s.box([0, 2.5, mid], [19, 5, 19], concrete)
  s.box([0, 0.68, mid], [20, 1.36, 20], frame)
  s.box([0, 4.7, mid], [19.4, 0.6, 19.4], coal)
  s.box([0, 72, mid - 1], [4.5, 135, 4.7], coal)
  for (const side of signs) {
    s.box([side * 2.26, 72, mid - 1], [0.31, 134, 4.9], steel)
    s.cylinder([side * 2.7, 71.5, mid + 3.5], 0.71, 134, zinc)
    s.cylinder([side * 4.3, 71.5, mid + 3.5], 0.49, 134, oxide)
    s.cylinder([side * 5.37, 71.5, mid + 3.5], 0.29, 134, steel)
    s.box([side * 7.8, 72, -19.8], [1.03, 134, 0.9], coal)
    s.box([side * 7.8, 72, -19.35], [1.31, 134, 0.24], zinc)
    s.box([side * 7.8, 72, -19.13], [0.42, 134, 0.27], frame)
    for (const dir of signs) {
      const x = side * 8
      const z = mid + dir * 8
      s.box([x, 72, z], [1.44, 136, 1.44], frame)
      s.box([x + 0.71 * side, 72, z], [0.16, 136, 1.55], steel)
      s.box([x, 72, z + dir * 0.7], [1.42, 136, 0.16], coal)
      s.box([x, 5.9, z], [2.76, 3.6, 2.76], oxide)
      s.box([x, 7.82, z], [3, 0.33, 3], zinc)
      s.cylinder([x, 145.56, z], 0.21, 2.22, coal)
      s.cylinder([x, 146.87, z], 0.32, 0.42, red)
    }
    for (const k of [-6, 0, 6]) {
      s.box([side * 9.5, 2.67, mid + k], [0.27, 2.1, 3.95], coal)
      s.box([k, 2.49, mid + side * 9.51], [3.6, 3.6, 0.32], frame)
      for (let i = 0; i < 5; i++) {
        s.box([side * 9.72, 1.95 + i * 0.36, mid + k], [0.19, 0.15, 3.45], steel)
        s.box([k, 1.47 + 0.54 * i, mid + side * 9.72], [3, 0.37, 0.16], steel)
      }
    }
  }
  for (let bay = 0; bay < 9; bay++) {
    const y = 5 + bay * 15
    s.box([0, y, mid], [17.6, 0.84, 17.6], coal)
    s.box([0, y + 0.47, mid], [18, 0.2, 18], steel)
    for (const side of signs) {
      const base = y + (side === 1 ? 0 : 7.5)
      s.span([-5.6 * side, base, mid - 5], [5.6 * side, base + 7.5, mid - 5], 1.05, steel)
      s.span([-5.6 * side, base + 1.4, mid - 4.45], [5.6 * side, base + 8.9, mid - 4.45], 0.13, zinc)
      s.box([side * 5.8, y + 7.5, mid - 5], [2.5, 0.34, 3.5], frame)
      s.box([0, y + 1.65, mid + side * 8.8], [17.7, 0.12, 0.12], zinc)
      s.box([side * 8.8, y + 1.65, mid], [0.12, 0.12, 17.7], zinc)
      for (let i = -2; i <= 2; i++) {
        s.box([3.09 * i, y + 1.12, mid + side * 8.8], [0.1, 1.1, 0.1], steel)
        s.box([side * 8.8, y + 1.12, mid + 3.09 * i], [0.1, 1.1, 0.1], steel)
      }
      for (const dir of signs) {
        const a = dir * 8
        const b = side * 8
        s.box([a, y, mid + b], [2.24, 2.12, 2.24], bay === 8 ? oxide : frame)
        s.span([a, y, mid + b], [-a, y + 15, mid + b], 0.77, frame)
        s.span([b, y, mid + a], [b, y + 15, mid - a], 0.77, frame)
        s.span([a, y, mid + b * 1.051], [-a, y + 15, mid + b * 1.051], 0.16, steel)
        s.span([b * 1.051, y, mid + a], [b * 1.051, y + 15, mid - a], 0.16, steel)
        s.cylinder([side * 2.7, y + 7 + dir * 0.3, mid + 3.5], 0.84, 0.21, frame)
      }
    }
  }
  s.box([0, 140.8, mid], [16.4, 7, 16.3], coal)
  s.box([0, 144.5, mid], [18.5, 0.6, 18.8], zinc)
  s.box([0, 144.96, mid - 2], [9, 0.71, 6], steel)
  for (const side of signs) {
    s.box([side * 8.24, 140.9, mid], [0.15, 3.7, 14], 0x324853)
    s.box([side * 8.28, 143, mid], [0.22, 0.44, 15], oxide)
    for (let i = -5; i <= 5; i++) {
      s.box([side * 8.37, 140.8, mid + i * 1.35], [0.19, 6.7, 0.18], steel)
      s.box([i * 1.35, 140.8, mid + side * 8.26], [0.35, 6.7, 0.25], steel)
    }
    s.box([side * 5.72, 139.3, -19.1], [3.1, 2.3, 4], frame)
    s.box([side * 5.72, 140.5, -19.1], [3.4, 0.31, 4.4], zinc)
    s.span([side * 4.35, 139.4, -18], [side * 7.1, 139.4, -18], 2.12, coal, true)
    s.span([side * 6, 144.7, mid], [0, 152, mid], 0.086, zinc)
  }
  s.cylinder([0, 149.8, mid], 0.23, 10, zinc)
  s.cylinder([0, 154.9, mid], 0.34, 0.51, red)
}

function launchMount(s: Structure, root: Group, seed: number) {
  const slab = platform(seed)
  slab.castShadow = false
  root.add(slab)
  const ring = new Structure()
  ring.cylinder([0, 11.95, 0], 9.5, 3.34, coal)
  ring.cylinder([0, 12.84, 0], 10.17, 0.81, frame)
  ring.cylinder([0, 13.51, 0], 10.78, 0.24, steel)
  ring.cylinder([0, 13.7, 0], 7.45, 0.19, zinc)
  ring.cylinder([0, 14.28, 0], 5.78, 1.13, coal)
  ring.cylinder([0, 14.91, 0], 5.21, 0.18, steel)
  for (let k = 0; k < 12; k++) {
    const a = (k * turn) / 12
    if (k % 2 === 0) {
      s.span(radial(10.75, a, 1.2), radial(7.8, a, 11.8), 3.64, frame, true)
      s.span(radial(12.4, a, 1.32), radial(9.63, a, 10.9), 0.62, steel, true)
      s.cylinder(radial(10.75, a, 1.91), 2.34, 1.79, oxide)
      s.cylinder(radial(10.75, a, 1.46), 2.6, 0.55, coal)
      s.cylinder(radial(10.75, a, 2.83), 2.47, 0.24, steel)
      for (const d of signs) {
        s.span(radial(12.5, a + 0.08 * d, 2.7), radial(9.6, a + 0.1 * d, 10.8), 0.25, oxide, true)
        s.box(radial(15.4, a + d * 0.1, 1.44), [0.36, 0.6, 5.55], steel, a)
        s.box(radial(15.4, a + d * 0.1, 1.77), [0.25, 0.14, 5.55], gold, a)
      }
      for (let i = 0; i < 10; i++) s.box(radial(13.35 + 0.47 * i, a, 1.36), [2.76, 0.41, 0.27], frame, a)
    }
    s.box(radial(8.38, a, 12.2), [2.25, 3.31, 2.63], frame, a)
    s.box(radial(9.81, a, 11.53), [1.63, 1.45, 0.34], coal, a)
    s.box(radial(10, a, 11.5), [1.32, 0.95, 0.13], steel, a)
    s.box(radial(6.01, a, 14.28), [1.06, 1.35, 1.91], steel, a)
    s.box(radial(5.77, a, 14.78), [0.79, 0.44, 1.12], coal, a)
    for (let j = 0; j < 3; j++) {
      const b = a + (j * turn) / 36
      s.box(radial(10.51, b, 14.15), [0.088, 1.15, 0.088], zinc, b)
      s.span(radial(10.51, b, 14.71), radial(10.51, b + turn / 36, 14.71), 0.088, zinc)
      s.box(radial(10.21, b, 12.86), [0.59, 0.39, 0.17], j === 0 ? gold : oxide, b)
    }
  }
  ring.build(root, 0.28, 0.66, false, 56)
}

function chopstick(parent: Group, side: number) {
  const pivot = new Group()
  parent.add(pivot)
  pivot.name = side < 0 ? 'port-fork' : 'starboard-fork'
  pivot.position.set(side * seat, 0, pivotZ)
  const s = new Structure()
  const x = side * 0.97
  s.cylinder([0, -3.18, 0], 1.12, 10.9, steel)
  for (const y of [0.92, -1.2, -6.4, -7.69]) {
    s.cylinder([0, y, 0], 1.54, 0.55, coal)
    s.cylinder([0, y + 0.35, 0], 1.49, 0.17, oxide)
  }
  s.box([0, -0.12, 16], [0.8, 0.24, 16], zinc)
  s.box([0, -0.28, 16], [0.74, 0.12, 16.3], oxide)
  s.box([x, -0.45, tip / 2], [2.56, 0.22, tip], steel)
  s.box([x, -0.97, tip / 2], [1.98, 0.9, tip], coal)
  s.box([x, -1.46, tip / 2], [2.46, 0.22, tip], steel)
  s.box([side * 2.01, -0.97, tip / 2], [0.16, 0.74, tip], gold)
  s.box([side * 1.74, -0.26, tip / 2], [0.31, 0.17, tip], gold)
  s.box([side * 0.27, -0.76, tip / 2], [0.63, 0.48, tip], frame)
  const depth = (z: number) => -7.46 + (5.55 * z) / tip
  for (const u of [0.16 * side, 1.82 * side]) {
    s.span([u, depth(0), 0], [u, depth(tip), tip], 0.51, frame)
    for (let k = 0; k < 7; k++) {
      const a = (tip * k) / 7
      const b = (tip * (k + 1)) / 7
      const m = (a + b) / 2
      s.span([u, -1.4, a], [u, depth(m), m], 0.34, steel)
      s.span([u, depth(m), m], [u, -1.4, b], 0.34, steel)
      s.box([u, depth(m), m], [0.57, 0.63, 0.72], coal)
    }
  }
  s.span([x, -6.54, 0], [x, -1.67, 9.2], 0.83, oxide, true)
  s.span([x, -4, 4.8], [x, -1.54, 9.52], 0.57, zinc, true)
  for (let i = 0; i < 14; i++) {
    const z = ((i + 0.5) * tip) / 14
    s.box([x, -0.96, z], [2.23, 1, 0.14], frame)
    s.box([side * 2.15, -0.96, z + 0.25], [0.12, 0.37, 0.24], zinc)
    s.box([x, depth(z), z], [1.72, 0.29, 0.31], steel)
    if (i >= 4 && i <= 11) {
      s.box([0, -0.63, z], [0.72, 0.67, 0.73], frame)
      s.box([side * 1.31, -0.29, z], [0.29, 0.17, 0.19], coal)
    }
  }
  for (const start of [1.1, 20.7]) {
    for (let i = 0; i < 6; i++) {
      const z = start + 0.94 * i
      s.box([side * 2.15, -0.98, z], [0.13, 0.87, 0.47], coal, 0, 0.52)
    }
  }
  s.box([x, -1.2, tip], [2.49, 1.8, 0.48], gold)
  for (const i of [-1, 0, 1]) {
    s.span([x + 0.65 * i - 0.27, -1.98, tip + 0.25], [x + 0.65 * i + 0.27, -0.44, tip + 0.25], 0.32, coal)
  }
  s.box([x, -0.27, tip], [0.74, 0.26, 0.56], red)
  s.build(pivot, 0.41, 0.46, false, 14)
  return pivot
}

function carriage(parent: Group) {
  const slide = new Group()
  slide.name = 'catch-carriage'
  parent.add(slide)
  const s = new Structure()
  for (const y of [1.25, -7.5]) {
    s.box([0, y, -17.98], [17.8, 1.41, 2.53], frame)
    s.box([0, y, -16.68], [16.8, 0.72, 0.28], coal)
    s.box([0, y + 0.68, -17.98], [18.1, 0.21, 2.76], zinc)
  }
  for (const side of signs) {
    const x = side * 7.81
    s.box([x, -3, -17.79], [3.25, 12.7, 2.54], frame)
    s.box([x, -3, -16.46], [2.56, 10.9, 0.21], coal)
    s.box([x + side * 1.63, -3, -17.79], [0.31, 12, 2.11], coal)
    s.box([x + side * 1.75, -3, -17.32], [0.34, 11.4, 0.65], gold)
    s.span([0, 1.3, -17.58], [x, -7.4, -17.58], 0.81, steel)
    s.span([0, -7.4, -17.58], [x, 1.3, -17.58], 0.81, steel)
    for (let j = 0; j < 7; j++) s.box([x, 1.58 - j * 1.53, -16.3], [2.22, 0.4, 0.19], steel)
    for (const y of [2.67, -8.66]) {
      s.box([x, y, -17.8], [3.52, 1.42, 3.21], steel)
      s.box([x, y, -16.14], [3.2, 0.66, 0.22], oxide)
      s.box([side * 5.8, y, -17.1], [2.83, 0.97, 3.51], frame)
      s.box([side * seat, y, pivotZ], [2.82, 0.52, 2.86], steel)
    }
  }
  s.build(slide, 0.37, 0.52, false)
  const forks = signs.map((side) => chopstick(slide, side))
  return { slide, forks }
}

function rigging(parent: Group) {
  const lines = new InstancedMesh(
    new CylinderGeometry(0.5, 0.5, 1, 8),
    new MeshStandardMaterial({ metalness: 0.36, roughness: 0.53 }),
    10,
  )
  lines.name = 'hoist-lines'
  lines.frustumCulled = false
  parent.add(lines)
  const tint = new Color()
  for (let i = 0; i < 10; i++) lines.setColorAt(i, tint.setHex([coal, steel, coal, oxide, zinc][i % 5]))
  const matrix = new Matrix4()
  const up = new Vector3(0, 1, 0)
  const q = new Quaternion()
  const scale = new Vector3()
  const dir = new Vector3()
  const anchor = new Vector3()
  return (height: number, angle: number) => {
    let i = 0
    for (const side of signs) {
      const top = height + 3
      for (const x of [5.03, 5.71, 6.39]) {
        matrix.makeScale(0.17, 139 - top, 0.17)
        matrix.setPosition(side * x, (139 + top) * 0.5, -17.13)
        lines.setMatrixAt(i++, matrix)
      }
      anchor.set(side * 1.16, height - 6.57, -17.01)
      dir.set(side * (seat + 6.2 * Math.sin(angle)), height - 4.07, pivotZ + 6.2 * Math.cos(angle))
      dir.sub(anchor)
      const length = dir.length()
      dir.normalize()
      q.setFromUnitVectors(up, dir)
      matrix.compose(anchor.addScaledVector(dir, 3.17), q, scale.set(0.76, 6.34, 0.76))
      lines.setMatrixAt(i++, matrix)
      matrix.compose(anchor.addScaledVector(dir, length * 0.5), q, scale.set(0.44, length - 6.34, 0.44))
      lines.setMatrixAt(i++, matrix)
    }
    lines.instanceMatrix.needsUpdate = true
  }
}

function disconnect(parent: Group, fixed: Structure) {
  const pivot = new Group()
  pivot.name = 'ship-disconnect'
  pivot.position.set(-12, 90, -21)
  parent.add(pivot)
  const length = Math.hypot(12, 21) - 4.61
  const yaw = Math.atan2(12, 21)
  fixed.box([-10.2, 90, -21], [5.12, 4.8, 2.11], frame)
  fixed.cylinder([-12, 90, -21], 1.23, 6.06, steel)
  fixed.span([-8, 82, -22], [-12, 89, -21], 0.91, frame)
  const arm = new Structure()
  const reach = length - 1.32
  for (const side of signs) {
    arm.box([0, side * 1.53, reach / 2], [2, 0.37, reach], frame)
    arm.span([side * 0.53, 0, 0], [side * 0.53, 0, length - 0.55], 0.72, zinc, true)
    for (let k = 0; k < 6; k++) {
      const a = (reach * k) / 6
      const b = (reach * (k + 1)) / 6
      arm.span([side, -1.54, a], [side, 1.54, b], 0.27, steel)
      arm.box([side, 0, a], [0.22, 3.36, 0.23], k % 2 ? oxide : steel)
    }
  }
  arm.box([0, 0, length - 1.55], [2.75, 4.17, 1.41], coal)
  arm.box([0, 0, length - 0.57], [2.24, 3.19, 0.74], oxide)
  arm.box([0, 0, length - 0.16], [1.74, 2.62, 0.32], zinc)
  arm.build(pivot, 0.4, 0.47, false)
  return (t: number) => {
    pivot.rotation.y = yaw - (yaw + Math.PI / 2) * t
  }
}

function obstructionLights(parent: Group) {
  const positions = new Float32BufferAttribute(
    [
      0, 155.22, -29, -8, 147.2, -21, 8, 147.2, -21, -8, 147.2, -37, 8, 147.2, -37, -8.86, 96.1, -20, 8.86,
      96.1, -20, -8.86, 51.1, -20, 8.86, 51.1, -20, 0, 0, 0, 0, 0, 0,
    ],
    3,
  )
  const colors = new Float32BufferAttribute(new Array(positions.count * 3).fill(0), 3)
  for (let i = 0; i < positions.count; i++) colors.setXYZ(i, 3.5, 0.055, 0.025)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', colors)
  const material = new PointsMaterial({
    size: 3.8,
    vertexColors: true,
    map: glowMap(),
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
  const lights = new Points(geometry, material)
  lights.frustumCulled = false
  parent.add(lights)
  return (time: number, height: number, angle: number, latched: boolean) => {
    material.opacity = 0.38 + 0.62 * Math.pow(Math.cos(time * 2.21), 8)
    const x = seat + 0.97 * Math.cos(angle) + (tip + 0.36) * Math.sin(angle)
    const z = pivotZ - 0.97 * Math.sin(angle) + (tip + 0.36) * Math.cos(angle)
    for (let i = 0; i < 2; i++) {
      positions.setXYZ(i + 9, signs[i] * x, height - 0.12, z)
      colors.setXYZ(i + 9, latched ? 0.12 : 3.5, latched ? 2.89 : 0.055, 0.055)
    }
    positions.needsUpdate = colors.needsUpdate = true
  }
}

export function createStarbase(seed: number) {
  const root = new Group()
  root.name = 'Starbase'
  const fixed = new Structure()
  tower(fixed)
  launchMount(fixed, root, seed)
  const retract = disconnect(root, fixed)
  texasCoast(root, fixed, seed)
  fixed.build(root, 0.32, 0.61, false, 12)
  const { slide, forks } = carriage(root)
  const tension = rigging(root)
  const flash = obstructionLights(root)
  let previousHeight = -1
  let previousAngle = -1
  function pose(
    time: number,
    rail: number,
    grip: number,
    umbilical: number,
    catchMode: boolean,
    ship: boolean,
  ) {
    const height = catchMode ? rail : 52
    const angle = spread * (catchMode ? 1 - clamp(grip, 0, 1) : 1)
    if (previousHeight !== height || previousAngle !== angle) {
      slide.position.y = height
      forks[0].rotation.y = -angle
      forks[1].rotation.y = angle
      tension(height, angle)
      previousHeight = height
      previousAngle = angle
    }
    retract(catchMode ? 1 : clamp(umbilical, 0, 1))
    const skirt = height - (ship ? support.ship : support.booster)
    flash(time, height, angle, catchMode && grip >= 0.999 && skirt > 15)
  }
  pose(0, 52, 0, 0, false, false)
  return { root, pose }
}
