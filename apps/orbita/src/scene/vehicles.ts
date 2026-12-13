import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import type { VehicleId as Id } from '../game/flight'
type VehicleId = Exclude<Id, 'starship'>
type Paint = CanvasRenderingContext2D
type Point = [y: number, radius: number]
type XYZ = [number, number, number]

export type VehicleModel = {
  root: THREE.Group
  stages: THREE.Group[]
  boosters: THREE.Group[]
  fairings: THREE.Group[]
  payload: THREE.Group
  trunk: THREE.Group | null
  legs: THREE.Group[]
  stageBases: number[]
  setLegs: (amount: number) => void
  setPanels: (amount: number) => void
}

const pi = Math.PI
const circle = 2 * pi
const up = new THREE.Vector3(0, 1, 0)
const white = '#edf1ee'
const frost = '#d7e1e3'
const metal = '#93a5b3'
const graphite = '#343d49'
const carbon = '#151923'
const orange = '#e96127'
const gold = '#e5a645'
const blue = '#164580'

function group(parent: THREE.Group, name: string, y = 0) {
  const child = new THREE.Group()
  child.name = name
  child.position.y = y
  parent.add(child)
  return child
}

function radial(radius: number, theta: number, y: number): XYZ {
  return [Math.sin(theta) * radius, y, Math.cos(theta) * radius]
}

// Batch fixed details within each moving part. Separating a stage never requires rebuilding a mesh.
class Details {
  parts: THREE.BufferGeometry[] = []

  add(shape: THREE.BufferGeometry, color: string) {
    const tint = new THREE.Color(color)
    const values = new Float32Array(shape.attributes.position.count * 3)
    for (let i = 0; i < values.length; i += 3) tint.toArray(values, i)
    shape.setAttribute('color', new THREE.BufferAttribute(values, 3))
    this.parts.push(shape)
  }

  box(color: string, size: XYZ, at: XYZ, yaw = 0) {
    this.add(new THREE.BoxGeometry(...size).rotateY(yaw).translate(...at), color)
  }

  drum(color: string, bottom: number, top: number, r: number, rTop = r, x = 0, z = 0, sides = 48) {
    this.add(
      new THREE.CylinderGeometry(rTop, r, top - bottom, sides).translate(x, (top + bottom) / 2, z),
      color,
    )
  }

  beam(color: string, radius: number, a: XYZ, b: XYZ) {
    const origin = new THREE.Vector3(...a)
    const axis = new THREE.Vector3(...b).sub(origin)
    const center = origin.addScaledVector(axis, 0.5)
    const shape = new THREE.CylinderGeometry(radius, radius, axis.length(), 7)
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()))
    this.add(shape.translate(center.x, center.y, center.z), color)
  }

  attach(parent: THREE.Group) {
    const mesh = new THREE.Mesh(
      mergeGeometries(this.parts),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.34,
        roughness: 0.49,
      }),
    )
    mesh.name = 'Trim'
    parent.add(mesh)
    this.parts.length = 0
  }
}

function paint(width: number, height: number, draw: (ctx: Paint) => void) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.scale(width / 1000, height / 1000)
  draw(ctx)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function stripe(ctx: Paint, color: string, y: number, height: number) {
  ctx.fillStyle = color
  ctx.fillRect(0, y, 1000, height)
}

function hatch(ctx: Paint, x: number, y: number, w: number, h: number) {
  ctx.save()
  ctx.translate(x - w / 2, y - h / 2)
  ctx.scale(w / 100, h / 100)
  ctx.fillStyle = '#263d5099'
  ctx.fillRect(0, 0, 100, 100)
  ctx.fillStyle = '#d7e2e8'
  ctx.fillRect(5, 6, 90, 90)
  ctx.fillStyle = '#495461'
  for (const i of [9, 87]) {
    ctx.fillRect(i, 10, 5, 6)
    ctx.fillRect(i, 85, 5, 6)
  }
  ctx.fillRect(17, 44, 13, 12)
  ctx.fillStyle = '#8da0a8'
  for (let i = 0; i < 4; i++) ctx.fillRect(49, 35 + i * 10, 31, 5)
  ctx.restore()
}

function label(
  ctx: Paint,
  color: string,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  vertical = false,
) {
  ctx.save()
  ctx.translate(x, y)
  if (vertical) ctx.rotate(pi / 2)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 100px Arial, sans-serif'
  ctx.fillStyle = color
  const length = ctx.measureText(text).width
  ctx.scale((vertical ? h : w) / length, (vertical ? w : h) / 75)
  ctx.fillText(text, 0, 0)
  ctx.restore()
}

function flag(ctx: Paint, id: VehicleId, x: number, y: number, w: number, h: number) {
  ctx.save()
  ctx.translate(x - w / 2, y - h / 2)
  ctx.scale(w / 180, h / 100)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(-3, -3, 186, 106)
  if (id === 'falcon') {
    ctx.fillStyle = '#bd2940'
    for (let i = 0; i < 13; i += 2) ctx.fillRect(0, (i * 100) / 13, 180, 100 / 13)
    ctx.fillStyle = '#152c59'
    ctx.fillRect(0, 0, 76, 54)
    ctx.fillStyle = white
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 6 - (i % 2); j++) ctx.fillRect(4 + j * 12 + (i % 2) * 6, 2 + i * 6, 3, 3)
    }
  } else if (id === 'soyuz') {
    ctx.fillStyle = '#1f4daf'
    ctx.fillRect(0, 33, 180, 34)
    ctx.fillStyle = '#d02f34'
    ctx.fillRect(0, 67, 180, 33)
  } else {
    ctx.fillStyle = '#ff9226'
    ctx.fillRect(0, 0, 180, 33)
    ctx.fillStyle = '#0a8636'
    ctx.fillRect(0, 67, 180, 33)
    ctx.strokeStyle = '#132e74'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(90, 50, 14, 0, circle)
    ctx.stroke()
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 12
      ctx.beginPath()
      ctx.moveTo(90 + Math.sin(a) * 14, 50 + Math.cos(a) * 14)
      ctx.lineTo(90 - Math.sin(a) * 14, 50 - Math.cos(a) * 14)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function skin(base: string, seams: number[], graphics: (ctx: Paint) => void, height = 1024) {
  const map = paint(768, height, (ctx) => {
    stripe(ctx, base, 0, 1000)
    graphics(ctx)
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = 'rgba(25,34,40,0.12)'
      ctx.fillRect((i + 0.5) * 62.5, 0, 1.4, 1000)
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(10,25,40,0.025)'
      ctx.fillRect((i + 0.5) * 62.5, 0, 62.5, 1000)
    }
    const px = 1000 / height
    for (const y of seams) {
      stripe(ctx, '#14233366', y, px * 1.6)
      stripe(ctx, '#ffffffaa', y + px * 1.6, px * 1.5)
      ctx.fillStyle = '#16223366'
      for (let x = 0; x < 1000; x += 8) ctx.fillRect(x, y - 4 * px, 2, 1.8 * px)
    }
    const shade = ctx.createLinearGradient(0, 0, 0, 1000)
    shade.addColorStop(0, '#14212d33')
    shade.addColorStop(0.04, '#14212d00')
    shade.addColorStop(0.88, '#14212d00')
    shade.addColorStop(1, '#14212d40')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, 1000, 1000)
  })
  return new THREE.MeshStandardMaterial({ color: map ? '#fff' : base, map, metalness: 0.17, roughness: 0.51 })
}

// A shared longitudinal coordinate keeps the paint continuous over tapered sections and split shells.
function profile(points: Point[], start = -pi, length = circle, sides = 64) {
  const geometry = new THREE.LatheGeometry(
    points.map(([y, r]) => new THREE.Vector2(r, y)),
    sides,
    start,
    length,
  )
  const { uv, position } = geometry.attributes
  const y0 = points[0][0]
  const span = points[points.length - 1][0] - y0
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + (start + uv.getX(i) * length) / circle, (position.getY(i) - y0) / span)
  }
  return geometry
}

function shell(parent: THREE.Group, points: Point[], material: THREE.Material) {
  const mesh = new THREE.Mesh(profile(points), material)
  mesh.name = 'Hull'
  parent.add(mesh)
  return mesh
}

function skirt(d: Details, r: number, height: number, x = 0, z = 0) {
  d.drum(graphite, 0, height, r, r * 0.55, x, z, 20)
  d.add(new THREE.CircleGeometry(r * 0.85, 20).rotateX(pi / 2).translate(x, 0, z), '#080f1c')
  d.drum(metal, 0, height * 0.08, r * 1.05, r * 1.02, x, z, 20)
  d.drum('#b17a57', height * 0.59, height * 0.72, r * 0.8, r * 0.74, x, z, 20)
}

function rails(d: Details, r: number, y0: number, y1: number, color: string) {
  for (const a of [-1.34, 1.8]) {
    d.box(color, [0.048, y1 - y0, 0.026], radial(r, a, (y0 + y1) / 2), a)
    for (let i = 0; i <= 5; i++) {
      d.box(metal, [0.059, 0.024, 0.031], radial(r, a, y0 + ((y1 - y0) * i) / 5), a)
    }
  }
}

function landingLegs(parent: THREE.Group) {
  const foot = new THREE.Group()
  const d = new Details()
  for (const side of [-1, 1]) {
    d.beam(carbon, 0.032, [side * 0.11, 0, 0], [side * 0.038, 1.32, 0.03])
    d.beam(graphite, 0.014, [side * 0.1, 0.1, 0.025], [side * 0.016, 1.15, 0.043])
    d.box(graphite, [0.068, 0.088, 0.078], [side * 0.092, 0, 0.01])
  }
  d.box(carbon, [0.145, 0.84, 0.04], [0, 0.44, 0.005])
  d.box(carbon, [0.092, 0.44, 0.039], [0, 1.054, 0.024])
  d.box('#292d36', [0.176, 0.094, 0.056], [0, 1.29, 0.046])
  d.attach(foot)
  const legs: THREE.Group[] = []
  const rods: THREE.Mesh[] = []
  const strut = new THREE.CylinderGeometry(0.018, 0.013, 1, 8)
  const steel = new THREE.MeshStandardMaterial({ color: metal, roughness: 0.34, metalness: 0.57 })
  for (let i = 0; i < 4; i++) {
    const yaw = ((i + 0.5) * pi) / 2
    const leg = foot.clone()
    leg.name = 'Landing leg ' + (i + 1)
    leg.position.set(...radial(0.34, yaw, 0.43))
    leg.rotation.set(0, yaw, 0, 'YXZ')
    const rod = new THREE.Mesh(strut, steel)
    rod.name = 'Support'
    parent.add(leg, rod)
    legs.push(leg)
    rods.push(rod)
  }
  const anchor = new THREE.Vector3()
  const tip = new THREE.Vector3()
  const axis = new THREE.Vector3()
  function setLegs(amount: number) {
    const t = THREE.MathUtils.clamp(amount, 0, 1)
    for (const [i, leg] of legs.entries()) {
      leg.rotation.x = 1.84 * t
      tip.set(0, 1.18, 0.025).applyQuaternion(leg.quaternion).add(leg.position)
      anchor.set(...radial(0.34, leg.rotation.y, 1.55))
      axis.subVectors(tip, anchor)
      const rod = rods[i]
      rod.position.lerpVectors(tip, anchor, 0.5)
      rod.scale.y = axis.length()
      rod.quaternion.setFromUnitVectors(up, axis.normalize())
      rod.visible = t > 0.04
    }
  }
  setLegs(0)
  return { legs, setLegs }
}

const crewBase = 8.44

function falcon([lower, upper]: THREE.Group[], crew: boolean) {
  const d = new Details()
  for (let i = 0; i < 8; i++) {
    skirt(d, 0.075, 0.23, 0.206 * Math.sin((i * pi) / 4), 0.206 * Math.cos((i * pi) / 4))
  }
  skirt(d, 0.082, 0.23)
  d.drum(carbon, 0.18, 0.38, 0.326, 0.329)
  d.drum(graphite, 0.36, 0.424, 0.33)
  shell(
    lower,
    [
      [0.413, 0.324],
      [0.51, 0.323],
      [5.55, 0.323],
    ],
    skin(
      white,
      [12, 72, 196, 331, 487, 612, 744, 892, 959],
      (ctx) => {
        const soot = ctx.createLinearGradient(0, 560, 0, 1000)
        soot.addColorStop(0, '#28324300')
        soot.addColorStop(0.67, '#56484429')
        soot.addColorStop(1, '#40342eaa')
        ctx.fillStyle = soot
        ctx.fillRect(0, 0, 1000, 1000)
        for (const x of [0, 500, 1000]) {
          flag(ctx, 'falcon', x, 139, 158, 36)
          label(ctx, '#153359', 'FALCON', x, 395, 91, 304, true)
          label(ctx, '#307eb0', '9', x, 593, 94, 55, true)
          label(ctx, graphite, 'F9 • 01', x, 697, 98, 11)
        }
        for (const x of [90, 350, 590, 850]) {
          hatch(ctx, x, 239, 51, 23)
          hatch(ctx, x, 685, 57, 34)
          hatch(ctx, x, 887, 36, 24)
        }
      },
      2048,
    ),
  )
  rails(d, 0.323, 0.45, 5.51, frost)
  d.drum(graphite, 5.53, 5.58, 0.326)
  d.drum(carbon, 5.57, 6.4, 0.324)
  d.drum(graphite, 6.33, 6.38, 0.327)
  d.drum('#51555b', 6.398, 6.41, 0.306)
  d.drum(graphite, 6.41, 6.42, 0.247)
  for (let i = 0; i < 16; i++) {
    const a = (i * pi) / 8
    d.box(graphite, [0.026, 0.69, 0.012], radial(0.324, a, 5.985), a)
    d.box(metal, [0.046, 0.039, 0.017], radial(0.327, a, 6.361), a)
  }
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * pi) / 2
    d.box(graphite, [0.225, 0.307, 0.032], radial(0.33, a, 5.46), a)
    d.box(carbon, [0.201, 0.279, 0.034], radial(0.343, a, 5.46), a)
    for (let k = -2; k <= 2; k++) {
      d.box('#485363', [0.19, 0.013, 0.018], radial(0.365, a, 5.46 + 0.048 * k), a)
    }
    d.box(metal, [0.115, 0.052, 0.068], radial(0.329, a, 5.61), a)
  }
  d.attach(lower)
  skirt(d, 0.26, 0.51)
  d.drum(frost, 0.49, 0.56, 0.322)
  const top = crew ? crewBase - upper.position.y - 0.05 : 1.87
  shell(
    upper,
    [
      [0.54, 0.323],
      [top, 0.323],
    ],
    skin(
      '#fbfafa',
      [74, 170, 422, 848, 930],
      (ctx) => {
        for (const x of [0, 500, 1000]) {
          label(ctx, blue, 'SPACEX', x, 551, 232, 65)
          label(ctx, graphite, crew ? 'CREW DEMO-2' : 'ORBITAL FLIGHT', x, 650, 168, 22)
        }
        for (const x of [187, 363, 687, 863]) hatch(ctx, x, 282, 64, 101)
      },
      512,
    ),
  )
  d.drum(graphite, top - 0.02, top + 0.03, 0.329)
  if (crew) d.drum(metal, top + 0.03, top + 0.05, 0.327)
  else d.drum(frost, 1.9, 2.01, 0.28, 0.17)
  rails(d, 0.322, 0.62, top - 0.08, white)
  d.attach(upper)
  return landingLegs(lower)
}

function cluster(parent: THREE.Group, part: THREE.Group, count: number, radius: number, offset = 0) {
  return Array.from({ length: count }, (_, i) => {
    const booster = part.clone()
    const a = (i * circle) / count + offset
    booster.name = 'Booster ' + (i + 1)
    booster.rotation.y = a
    booster.position.set(...radial(radius, a, 0))
    parent.add(booster)
    return booster
  })
}

function soyuz([lower, core, upper]: THREE.Group[]) {
  const d = new Details()
  const side = new THREE.Group()
  const steel = '#677774'
  const cold = '#b7c8c4'
  for (const x of [-0.092, 0.092]) {
    for (const z of [-0.092, 0.092]) {
      skirt(d, 0.1, 0.25, x, z)
    }
  }
  d.drum(graphite, 0.2, 0.29, 0.257, 0.293)
  d.drum(orange, 0.28, 0.52, 0.296, 0.305)
  d.drum('#bf481d', 0.49, 0.56, 0.31)
  const body = shell(
    side,
    [
      [0.54, 0.302],
      [0.94, 0.303],
      [1.5, 0.289],
      [1.72, 0.27],
      [2.28, 0.229],
      [3.47, 0.124],
      [4.1, 0.069],
      [4.21, 0.033],
      [4.24, 0],
    ],
    skin(steel, [83, 181, 286, 454, 676, 747, 885], (ctx) => {
      stripe(ctx, frost, 0, 62)
      stripe(ctx, orange, 115, 44)
      stripe(ctx, cold, 164, 487)
      stripe(ctx, '#a3b4b1', 652, 22)
      stripe(ctx, '#384d4a', 849, 10)
      for (const x of [295, 665]) {
        ctx.fillStyle = '#5c6e70'
        ctx.fillRect(x, 415, 44, 485)
      }
      hatch(ctx, 537, 567, 84, 34)
    }),
  )
  const pos = body.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, (pos.getY(i) - 1.5) / 2.74)
    pos.setZ(i, pos.getZ(i) - 0.228 * t)
  }
  body.geometry.computeVertexNormals()
  d.beam('#7c918e', 0.018, [0, 0.56, 0.297], [0, 1.5, 0.286])
  d.beam(cold, 0.015, [0, 1.49, 0.287], [0, 3.8, -0.093])
  d.box(steel, [0.036, 0.315, 0.204], [0, 0.46, 0.363])
  d.box(orange, [0.042, 0.156, 0.184], [0, 0.385, 0.373])
  d.attach(side)

  for (const x of [-0.096, 0.096]) {
    for (const z of [-0.096, 0.096]) skirt(d, 0.095, 0.25, x, z)
  }
  d.drum(graphite, 0.22, 0.39, 0.286)
  d.drum(orange, 0.37, 0.82, 0.303, 0.301)
  shell(
    core,
    [
      [0.8, 0.299],
      [3.1, 0.299],
      [4.5, 0.414],
      [5.51, 0.414],
    ],
    skin(
      frost,
      [42, 114, 223, 341, 463, 775, 942],
      (ctx) => {
        stripe(ctx, steel, 0, 104)
        stripe(ctx, '#3d5553', 102, 10)
        stripe(ctx, orange, 115, 34)
        stripe(ctx, cold, 389, 540)
        stripe(ctx, steel, 760, 240)
        for (const x of [0, 500, 1000]) {
          label(ctx, '#2b464d', 'СОЮЗ', x, 223, 215, 37)
          label(ctx, '#d9552b', '2.1а', x, 275, 84, 23)
        }
        for (const x of [178, 323, 678, 823]) hatch(ctx, x, 249, 47, 45)
      },
      1536,
    ),
  )
  d.drum(orange, 5.48, 5.57, 0.421)
  d.drum(graphite, 5.57, 5.63, 0.413)
  d.drum(metal, 5.63, 5.82, 0.35, 0.14)
  for (let i = 0; i < 12; i++) {
    const angle = (i * circle) / 12
    const shoulder = radial(0.398, angle, 5.62)
    d.beam(steel, 0.021, shoulder, radial(0.369, angle + pi / 12, 6.15))
    d.beam(steel, 0.021, shoulder, radial(0.369, angle - pi / 12, 6.15))
  }
  d.drum('#3f5050', 6.12, 6.18, 0.388)
  d.attach(core)

  skirt(d, 0.216, 0.31)
  d.drum(steel, 0.26, 0.38, 0.378)
  shell(
    upper,
    [
      [0.37, 0.377],
      [1.72, 0.377],
    ],
    skin(
      white,
      [46, 264, 730, 967],
      (ctx) => {
        stripe(ctx, steel, 688, 312)
        stripe(ctx, orange, 602, 92)
        for (const x of [0, 500, 1000]) flag(ctx, 'soyuz', x, 345, 151, 165)
      },
      512,
    ),
  )
  d.drum(graphite, 1.7, 1.76, 0.381)
  d.drum(cold, 1.76, 1.9, 0.332, 0.183)
  rails(d, 0.375, 0.41, 1.67, cold)
  d.attach(upper)
  return cluster(lower, side, 4, 0.627, pi / 4)
}

function pslv([lower, second, third, upper]: THREE.Group[]) {
  const d = new Details()
  const side = new THREE.Group()
  const brick = '#ac492a'
  skirt(d, 0.122, 0.172)
  d.drum(graphite, 0.16, 0.238, 0.138, 0.166)
  shell(
    side,
    [
      [0.23, 0.164],
      [2.52, 0.164],
      [2.64, 0.147],
      [2.89, 0.042],
      [2.926, 0],
    ],
    skin(white, [128, 171, 523, 829, 960], (ctx) => {
      stripe(ctx, brick, 0, 118)
      stripe(ctx, brick, 147, 18)
      stripe(ctx, '#d1d6d3', 544, 209)
      stripe(ctx, brick, 852, 148)
      label(ctx, '#9d432b', 'ISRO', 500, 352, 123, 193, true)
      hatch(ctx, 430, 688, 121, 57)
    }),
  )
  d.box(frost, [0.038, 2.14, 0.032], [0.152, 1.38, 0])
  d.drum(metal, 0.598, 0.655, 0.168)
  d.drum(brick, 2.45, 2.493, 0.168)
  d.attach(side)

  skirt(d, 0.241, 0.264)
  d.drum(graphite, 0.235, 0.412, 0.299, 0.334)
  shell(
    lower,
    [
      [0.4, 0.33],
      [3.74, 0.33],
      [4.21, 0.34],
    ],
    skin(white, [52, 179, 281, 468, 671, 807, 967], (ctx) => {
      stripe(ctx, brick, 0, 78)
      stripe(ctx, '#d2926d', 78, 13)
      stripe(ctx, '#d4d7d4', 395, 400)
      stripe(ctx, brick, 816, 184)
      for (const x of [0, 500, 1000]) label(ctx, carbon, 'PSLV · XL', x, 223, 218, 26)
    }),
  )
  d.drum(metal, 2.91, 2.96, 0.339)
  d.drum(white, 3.11, 3.19, 0.334)
  d.drum(carbon, 4.16, 4.22, 0.343)
  d.attach(lower)

  skirt(d, 0.217, 0.245)
  d.drum(brick, 0.216, 0.3, 0.332)
  shell(
    second,
    [
      [0.283, 0.331],
      [1.78, 0.331],
      [2.2, 0.302],
    ],
    skin(white, [82, 241, 712, 921], (ctx) => {
      stripe(ctx, '#b84f2f', 0, 140)
      stripe(ctx, carbon, 152, 27)
      stripe(ctx, brick, 752, 248)
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = carbon
        ctx.fillRect(i * 50, 581 + (i % 2) * 55, 50, 55)
      }
      for (const x of [0, 500, 1000]) {
        flag(ctx, 'pslv', x, 315, 172, 115)
        label(ctx, carbon, 'INDIA', x, 455, 178, 59)
      }
    }),
  )
  rails(d, 0.331, 0.33, 1.74, frost)
  d.drum(metal, 2.17, 2.23, 0.309)
  d.attach(second)

  skirt(d, 0.15, 0.175)
  d.drum(graphite, 0.13, 0.23, 0.301)
  d.drum(brick, 0.23, 0.96, 0.304)
  d.drum('#d17149', 0.28, 0.31, 0.307)
  d.drum('#89321f', 0.78, 0.83, 0.312)
  d.drum(frost, 0.931, 1.08, 0.304)
  d.attach(third)

  skirt(d, 0.136, 0.164)
  d.drum(graphite, 0.13, 0.2, 0.302)
  d.drum(white, 0.2, 0.586, 0.304, 0.358)
  d.drum(carbon, 0.572, 0.635, 0.362)
  d.drum(frost, 0.634, 0.794, 0.266, 0.152)
  d.attach(upper)
  return cluster(lower, side, 6, 0.506)
}

const missions = { falcon: 'PACE', soyuz: 'MetOp-A', pslv: 'AstroSat' }

function fairing(root: THREE.Group, id: VehicleId, base: number) {
  const radius = { falcon: 0.458, soyuz: 0.505, pslv: 0.445 }[id]
  const collar = { falcon: 0.328, soyuz: 0.379, pslv: 0.36 }[id]
  const h = 10 - base
  const noses: Record<VehicleId, Point[]> = {
    falcon: [
      [0.61, 1],
      [0.665, 0.987],
      [0.735, 0.94],
      [0.807, 0.84],
      [0.88, 0.675],
      [0.942, 0.466],
      [0.982, 0.247],
      [0.997, 0.097],
    ],
    soyuz: [
      [0.627, 1],
      [0.674, 0.968],
      [0.908, 0.431],
      [0.971, 0.25],
      [0.993, 0.13],
    ],
    pslv: [
      [0.507, 1],
      [0.59, 0.991],
      [0.7, 0.947],
      [0.77, 0.87],
      [0.83, 0.741],
      [0.917, 0.449],
      [0.984, 0.183],
    ],
  }
  const points: Point[] = [
    [0, collar],
    [0.104 * h, radius * 0.986],
    [0.128 * h, radius],
  ]
  for (const [y, r] of noses[id]) points.push([h * y, radius * r])
  points.push([h, 0])
  const ink = { falcon: '#135c8f', soyuz: '#263b54', pslv: '#c9492a' }[id]
  const finish = skin('#f4f4f0', [221, 370, 736, 850, 887, 976], (ctx) => {
    stripe(ctx, id === 'falcon' ? '#e5e9e9' : ink, 899, 80)
    if (id === 'soyuz') stripe(ctx, orange, 867, 23)
    if (id === 'pslv') {
      stripe(ctx, '#a53828', 0, 144)
      stripe(ctx, orange, 162, 16)
    }
    for (const x of [0, 500, 1000]) {
      ctx.save()
      ctx.translate(x, 500)
      ctx.scale(1, 1.21)
      ctx.fillStyle = ink
      ctx.beginPath()
      ctx.arc(0, 0, 76, 0, circle)
      ctx.fill()
      ctx.fillStyle = id === 'pslv' ? '#ffc155' : '#48b9dd'
      ctx.beginPath()
      ctx.arc(-13, 30, 43, 0, circle)
      ctx.fill()
      ctx.strokeStyle = white
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.ellipse(0, 0, 77, 24, -0.55, 0, circle)
      ctx.stroke()
      ctx.fillStyle = white
      ctx.beginPath()
      ctx.arc(46, -44, 9, 0, circle)
      ctx.fill()
      ctx.restore()
      label(ctx, ink, missions[id], x, 653, id === 'falcon' ? 157 : 217, 51)
    }
    for (const x of [250, 750]) flag(ctx, id, x, 556, 122, 91)
    for (const x of [99, 401, 599, 901]) hatch(ctx, x, 796, 47, 59)
    for (const x of [250, 750]) hatch(ctx, x, 274, 65, 81)
  })
  const lining = paint(768, 512, (ctx) => {
    stripe(ctx, '#505b63', 0, 1000)
    for (let x = 0; x < 1000; x += 62.5) {
      for (let y = 0; y < 1000; y += 100) {
        ctx.fillStyle = '#303d49'
        ctx.fillRect(x + 2, y + 3, 57, 91)
        ctx.fillStyle = '#bdc1bb'
        ctx.fillRect(x + 5, y + 6, 53, 85)
        ctx.fillStyle = '#9b9f9e'
        ctx.fillRect(x + 7, y + 12, 49, 78)
      }
    }
    for (const y of [187, 403, 789, 975]) {
      stripe(ctx, graphite, y, 19)
      stripe(ctx, metal, y + 4, 10)
    }
    for (const x of [0, 500, 1000]) {
      ctx.fillStyle = '#d4a669'
      ctx.fillRect(x - 11, 0, 22, 1000)
    }
  })
  const liner = new THREE.MeshStandardMaterial({
    map: lining,
    color: lining ? '#eee9e4' : '#667179',
    metalness: 0.32,
    side: THREE.BackSide,
  })
  return [-1, 1].map((side) => {
    const half = group(root, side < 0 ? 'Port fairing' : 'Starboard fairing', base)
    const a = side < 0 ? -pi : 0
    half.add(new THREE.Mesh(profile(points, a, pi, 32), finish))
    const inside: Point[] = points.map(([y, r]) => [y * 0.992, r * 0.96])
    half.add(new THREE.Mesh(profile(inside, a, pi, 32), liner))
    const d = new Details()
    for (const sign of [-1, 1]) {
      for (let i = 1; i < points.length; i++) {
        const [y0, r0] = points[i - 1]
        const [y1, r1] = points[i]
        d.beam(
          metal,
          0.007,
          [side * 0.003, y0 * 0.994, sign * r0 * 0.976],
          [side * 0.003, y1 * 0.994, sign * r1 * 0.976],
        )
      }
    }
    d.add(
      new THREE.CylinderGeometry(collar, collar, 0.024, 24, 1, true, a, pi).translate(0, 0.012, 0),
      graphite,
    )
    d.attach(half)
    return half
  })
}

function panels(payload: THREE.Group) {
  const map = paint(512, 256, (ctx) => {
    stripe(ctx, '#0f1f42', 0, 1000)
    const colors = ['#173976', '#224782', '#1d3563', '#233074', '#254485']
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 5; j++) {
        ctx.fillStyle = colors[(i + 3 * j) % colors.length]
        ctx.fillRect(i * 100 + 3, j * 200 + 6, 94, 188)
      }
    }
    ctx.fillStyle = '#7dadde'
    for (let x = 0; x <= 1000; x += 100) ctx.fillRect(x, 0, 3, 1000)
    for (let y = 0; y <= 1000; y += 100) ctx.fillRect(0, y, 1000, 5)
    const glint = ctx.createLinearGradient(0, 0, 970, 745)
    glint.addColorStop(0, '#14225f00')
    glint.addColorStop(0.47, '#95ddf027')
    glint.addColorStop(1, '#21204055')
    ctx.fillStyle = glint
    ctx.fillRect(0, 0, 1000, 1000)
  })
  const finish = new THREE.MeshStandardMaterial({
    map,
    color: map ? '#ffffff' : '#274786',
    side: THREE.DoubleSide,
    metalness: 0.32,
    roughness: 0.35,
    emissive: '#0d1945',
    emissiveIntensity: 0.35,
  })
  const panel = new THREE.Group()
  const d = new Details()
  for (const s of [-1, 1]) {
    d.box(metal, [0.58, 0.014, 0.016], [0.29, s * 0.148, 0])
    d.box('#f5dfb6', [0.016, 0.3, 0.02], [0.29 + s * 0.279, 0, 0])
    d.box(graphite, [0.58, 0.011, 0.025], [0.29, s * 0.155, 0])
  }
  d.box(gold, [0.068, 0.065, 0.028], [-0.017, 0, 0])
  d.attach(panel)
  panel.add(new THREE.Mesh(new THREE.PlaneGeometry(0.558, 0.29).translate(0.29, 0, 0), finish))
  const wings = [-1, 1].map((side) => {
    const pivot = group(payload, 'Solar wing')
    pivot.rotation.y = side < 0 ? pi : 0
    return Array.from({ length: 3 }, () => {
      const piece = panel.clone()
      pivot.add(piece)
      return piece
    })
  })
  function setPanels(amount: number) {
    const fold = ((1 - THREE.MathUtils.clamp(amount, 0, 1)) * pi) / 2
    for (const wing of wings) {
      let x = 0.235
      let y = 0.658
      for (const [i, piece] of wing.entries()) {
        const angle = (i % 2 ? 1 : -1) * fold
        piece.position.set(x, y, 0)
        piece.rotation.set(fold, 0, angle, 'ZXY')
        x += 0.58 * Math.cos(angle) + 0.038
        y += 0.58 * Math.sin(angle)
      }
    }
  }
  setPanels(0)
  return setPanels
}

function satellite(payload: THREE.Group, id: VehicleId) {
  const d = new Details()
  d.drum(metal, 0, 0.086, 0.17, 0.196, 0, 0, 12)
  d.box(graphite, [0.387, 0.079, 0.341], [0, 0.093, 0])
  const foil = paint(192, 192, (ctx) => {
    const colors = ['#f9df91', '#ffa933', '#b77a2d', '#e7aa3f', '#ffce67', '#fff4bd']
    stripe(ctx, '#dca036', 0, 1000)
    for (let i = 0; i < 1300; i++) {
      const x = ((i * 647) % 1060) - 30
      const y = ((i * 411) % 1040) - 20
      ctx.fillStyle = colors[i % colors.length]
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + 67 * Math.sin(i), y + 44)
      ctx.lineTo(x - 20, y + 97 * Math.cos(i * 13))
      ctx.fill()
    }
    const shade = ctx.createLinearGradient(0, 0, 690, 790)
    shade.addColorStop(0, '#5b3d2180')
    shade.addColorStop(0.43, '#fff8c42c')
    shade.addColorStop(0.61, '#ffd44a0f')
    shade.addColorStop(0.87, '#4b1f0140')
    shade.addColorStop(1, '#ffefad31')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, 1000, 1000)
  })
  payload.add(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.37, 0.416, 0.316).translate(0, 0.339, 0),
      new THREE.MeshStandardMaterial({
        map: foil,
        color: foil ? '#ffffff' : gold,
        roughness: 0.48,
        metalness: 0.43,
      }),
    ),
  )
  for (const sign of [-1, 1]) {
    d.box('#ffdc94', [0.013, 0.414, 0.333], [sign * 0.181, 0.341, 0])
    d.box(metal, [0.122, 0.036, 0.043], [sign * 0.189, 0.66, 0])
    d.box(graphite, [0.415, 0.023, 0.36], [0, 0.65 + sign * 0.104, 0])
    d.box(gold, [0.043, 0.122, 0.056], [sign * 0.208, 0.66, 0])
    d.box(graphite, [0.02, 0.38, 0.013], [sign * 0.136, 0.344, 0.163])
    d.box(white, [0.009, 0.395, 0.015], [sign * 0.136, 0.344, 0.166])
    for (const y of [0.15, 0.521]) {
      d.box(graphite, [0.044, 0.044, 0.02], [sign * 0.137, y, 0.167])
      d.box(metal, [0.025, 0.025, 0.025], [sign * 0.137, y, 0.169])
    }
  }
  d.box(gold, [0.375, 0.029, 0.328], [0, 0.32, 0])
  d.box(graphite, [0.145, 0.084, 0.023], [0, 0.403, 0.161])
  d.box(white, [0.109, 0.058, 0.026], [0, 0.404, 0.163])
  d.box(blue, [0.084, 0.016, 0.029], [0, 0.414, 0.164])
  d.box(white, [0.386, 0.207, 0.324], [0, 0.65, 0])
  d.box(graphite, [0.34, 0.092, 0.021], [0, 0.668, 0.166])
  d.box('#396e92', [0.198, 0.049, 0.025], [0, 0.669, 0.169])
  for (const x of [-0.14, -0.113, 0.113, 0.14]) d.box(metal, [0.013, 0.06, 0.029], [x, 0.666, 0.167])
  if (id === 'falcon') {
    d.box(frost, [0.35, 0.168, 0.254], [0, 0.837, -0.045])
    d.add(
      new THREE.CylinderGeometry(0.132, 0.132, 0.17, 24).rotateX(pi / 2).translate(0, 0.868, 0.13),
      graphite,
    )
    d.add(new THREE.CylinderGeometry(0.122, 0.122, 0.032, 32).rotateX(pi / 2).translate(0, 0.868, 0.2), metal)
    d.add(
      new THREE.CylinderGeometry(0.112, 0.112, 0.03, 32).rotateX(pi / 2).translate(0, 0.868, 0.215),
      carbon,
    )
    const glass = paint(128, 128, (ctx) => {
      const lens = ctx.createRadialGradient(400, 420, 10, 500, 530, 500)
      lens.addColorStop(0, '#080d25')
      lens.addColorStop(0.48, '#102458')
      lens.addColorStop(0.76, '#3376b7')
      lens.addColorStop(0.84, '#0f2951')
      lens.addColorStop(1, '#070f18')
      ctx.fillStyle = lens
      ctx.fillRect(0, 0, 1000, 1000)
      ctx.fillStyle = '#c9ffffae'
      ctx.beginPath()
      ctx.ellipse(315, 240, 168, 63, -0.57, 0, circle)
      ctx.fill()
    })
    payload.add(
      new THREE.Mesh(
        new THREE.CircleGeometry(0.098, 32).translate(0, 0.868, 0.231),
        new THREE.MeshBasicMaterial({ map: glass, color: glass ? '#fff' : blue }),
      ),
    )
    d.box(gold, [0.217, 0.035, 0.249], [0, 0.938, -0.058])
  } else if (id === 'soyuz') {
    d.drum(gold, 0.746, 0.926, 0.127)
    d.drum(white, 0.9, 0.992, 0.052, 0.2)
    d.drum(frost, 0.991, 1.005, 0.205)
    d.drum(graphite, 0.82, 0.847, 0.131)
    for (let i = 0; i < 3; i++) d.beam(graphite, 0.006, radial(0.154, (i * circle) / 3, 1), [0, 1.114, 0])
    d.drum(gold, 1.089, 1.135, 0.025)
    d.beam(metal, 0.012, [0.17, 0.64, 0.135], [0.172, 1.134, 0.135])
  } else {
    for (const x of [-0.093, 0.093]) {
      for (const z of [-0.086, 0.086]) {
        const top = z < 0 ? 1.061 : 0.969
        d.drum(graphite, 0.75, top, 0.08, 0.078, x, z, 16)
        d.drum(gold, top - 0.052, top - 0.029, 0.086, 0.086, x, z, 16)
        d.drum(metal, 0.8, 0.83, 0.086, 0.086, x, z, 16)
        d.drum('#080e22', top, top + 0.01, 0.065, 0.065, x, z, 16)
        d.drum('#225680', top + 0.01, top + 0.013, 0.042, 0.042, x, z, 16)
      }
    }
  }
  d.attach(payload)
  return panels(payload)
}

function dragonTrunk(trunk: THREE.Group) {
  const map = paint(1536, 512, (ctx) => {
    stripe(ctx, '#142438', 0, 1000)
    for (let i = 0; i < 48; i++) {
      for (let j = 0; j < 16; j++) {
        ctx.fillStyle = ['#1a3254', '#213c62', '#1d3755', '#193152'][(i + 3 * j) % 4]
        ctx.fillRect((i * 1000) / 48 + 1, j * 62.5 + 2, 19, 57)
      }
    }
    for (let i = 0; i <= 48; i++) {
      ctx.fillStyle = i % 4 === 0 ? '#99b1cc' : '#567893'
      ctx.fillRect((i * 1000) / 48, 0, i % 4 === 0 ? 1.4 : 0.7, 1000)
    }
    for (let i = 0; i <= 8; i++) stripe(ctx, '#6983a9', i * 125, 3)
    ctx.fillStyle = '#e5ecee'
    ctx.fillRect(334, 0, 332, 1000)
    for (let x = 338; x <= 662; x += 16) {
      ctx.fillStyle = '#8c9daa90'
      ctx.fillRect(x, 0, 1, 1000)
      ctx.fillStyle = '#ffffffab'
      ctx.fillRect(x + 1, 0, 1, 1000)
    }
    ctx.fillStyle = '#f6f7f5'
    ctx.fillRect(385, 115, 230, 745)
    label(ctx, '#183a60', 'DRAGON', 500, 377, 205, 132)
    label(ctx, '#334957', 'E N D E A V O U R', 500, 506, 151, 42)
    ctx.save()
    ctx.translate(500, 674)
    ctx.scale(1, 3)
    ctx.fillStyle = '#172d48'
    ctx.beginPath()
    ctx.arc(0, 0, 29, 0, circle)
    ctx.fill()
    ctx.fillStyle = '#297bae'
    ctx.beginPath()
    ctx.arc(0, 0, 20, 0, circle)
    ctx.fill()
    ctx.strokeStyle = '#f2fafb'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(0, 0, 29, 9, -0.52, 0, circle)
    ctx.stroke()
    ctx.fillStyle = '#ffae62'
    ctx.beginPath()
    ctx.arc(19, -19, 4, 0, circle)
    ctx.fill()
    ctx.restore()
    for (const x of [360, 640]) {
      hatch(ctx, x, 165, 28, 121)
      hatch(ctx, x, 811, 28, 121)
    }
    stripe(ctx, '#8398a4', 42, 8)
    stripe(ctx, '#c9d6d5', 946, 11)
  })
  shell(
    trunk,
    [
      [0.028, 0.324],
      [0.074, 0.328],
      [0.687, 0.328],
      [0.708, 0.325],
    ],
    new THREE.MeshStandardMaterial({ color: map ? '#fff' : white, map, metalness: 0.34, roughness: 0.39 }),
  )

  const d = new Details()
  d.drum(graphite, 0.014, 0.035, 0.326)
  d.drum(metal, 0.009, 0.014, 0.289)
  d.drum(carbon, 0.003, 0.009, 0.26)
  d.drum(graphite, 0, 0.004, 0.118)
  d.drum(metal, 0.032, 0.046, 0.33)
  d.drum(frost, 0.685, 0.721, 0.33)
  d.add(
    profile([
      [0.716, 0.33],
      [0.74, 0.35],
      [0.74, 0.317],
      [0.717, 0.307],
    ]),
    carbon,
  )
  for (let i = 0; i < 4; i++) {
    const yaw = ((i + 0.5) * pi) / 2
    const fin = new THREE.BoxGeometry(0.033, 0.58, 0.134)
    const pos = fin.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const top = pos.getY(j) > 0
      if (top) pos.setZ(j, pos.getZ(j) * 0.17 - 0.052)
      if (!top && pos.getZ(j) > 0) pos.setY(j, -0.228)
    }
    fin.computeVertexNormals()
    d.add(fin.translate(0, 0.377, 0.388).rotateY(yaw), i === 1 || i === 2 ? graphite : white)
    d.beam(metal, 0.008, radial(0.452, yaw, 0.151), radial(0.346, yaw, 0.666))
    d.box(graphite, [0.044, 0.542, 0.024], radial(0.33, yaw, 0.37), yaw)
    d.box(frost, [0.034, 0.48, 0.027], radial(0.331, yaw, 0.376), yaw)
    for (let k = 0; k < 4; k++) {
      const a = yaw + (k * pi) / 8
      d.box(metal, [0.035, 0.038, 0.016], radial(0.331, a, 0.065), a)
    }
  }
  d.attach(trunk)
}

function heatShield(payload: THREE.Group) {
  const map = paint(768, 768, (ctx) => {
    stripe(ctx, '#130f13', 0, 1000)
    for (let x = 0; x < 12; x++) {
      for (let y = 0; y < 12; y++) {
        const tint = Math.round(47 + 6 * Math.sin(12.2 * x + 7.3 * y))
        ctx.fillStyle = `rgb(${tint + 12},${tint + 1},${tint})`
        ctx.fillRect(x * 84 + 1, y * 84 + 1, 81, 81)
      }
    }
    const rim = ctx.createRadialGradient(500, 500, 330, 500, 500, 502)
    rim.addColorStop(0, '#170f1500')
    rim.addColorStop(0.82, '#241a1d66')
    rim.addColorStop(0.93, '#774e3b')
    rim.addColorStop(0.96, '#392423')
    rim.addColorStop(1, '#161724')
    ctx.fillStyle = rim
    ctx.fillRect(0, 0, 1000, 1000)
    for (let i = 0; i < 6; i++) {
      const a = (i * circle) / 6
      ctx.beginPath()
      ctx.arc(500 + 306 * Math.cos(a), 500 + 306 * Math.sin(a), 24, 0, circle)
      ctx.fillStyle = '#281f23'
      ctx.fill()
      ctx.strokeStyle = '#675452'
      ctx.lineWidth = 3
      ctx.stroke()
    }
  })
  const shield = shell(
    payload,
    [
      [0.692, 0],
      [0.694, 0.076],
      [0.7, 0.156],
      [0.711, 0.23],
      [0.725, 0.305],
      [0.734, 0.337],
      [0.743, 0.351],
      [0.749, 0.353],
    ],
    new THREE.MeshStandardMaterial({ map, color: map ? '#fff' : '#362829', roughness: 0.89 }),
  )
  shield.name = 'Heat shield'
  const { position, uv } = shield.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + position.getX(i) / 0.706, 0.5 + position.getZ(i) / 0.706)
  }
}

function dragonWindows(ctx: Paint) {
  stripe(ctx, '#f4f4f0', 0, 1000)
  for (const y of [63, 165, 691, 930]) {
    stripe(ctx, '#8e9ca8', y, 2)
    stripe(ctx, '#ffffff', y + 3, 5)
  }
  for (const x of [0, 500, 1000]) {
    ctx.strokeStyle = '#87969f'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(x - 70, 193, 140, 470, 21)
    ctx.stroke()
    ctx.strokeStyle = '#a4aeb3'
    ctx.beginPath()
    ctx.roundRect(x - 65, 208, 130, 437, 26)
    ctx.stroke()
    flag(ctx, 'falcon', x, 337, 75, 120)
    label(ctx, '#d42a33', 'NASA', x, 507, 97, 82)
    label(ctx, graphite, 'DM-2', x, 609, 46, 34)
    label(ctx, '#334255', 'UNITED STATES', x, 815, 129, 35)
    for (const sign of [-1, 1]) {
      const left = x + sign * 118
      ctx.save()
      ctx.translate(left, 399)
      ctx.transform(1, 0, sign * -0.029, 1, 0, 0)
      const glass = ctx.createLinearGradient(-33, -120, 27, 119)
      glass.addColorStop(0, '#0f1b34')
      glass.addColorStop(0.31, '#1b3d5d')
      glass.addColorStop(0.43, '#51a2bf')
      glass.addColorStop(0.47, '#94c8d1')
      glass.addColorStop(0.49, '#162d4d')
      glass.addColorStop(0.81, '#061120')
      glass.addColorStop(1, '#283747')
      const rim = (color: string | CanvasGradient, w: number, h: number) => {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.roundRect(-w / 2, -h / 2, w, h, [w * 0.27, w * 0.27, w * 0.31, w * 0.31])
        ctx.fill()
      }
      rim('#969faa', 79, 307)
      rim('#15171e', 74, 288)
      rim('#41566c', 63, 252)
      rim(glass, 59, 237)
      ctx.restore()
      hatch(ctx, x + sign * 101, 819, 42, 108)
      ctx.fillStyle = '#323a44'
      ctx.beginPath()
      ctx.ellipse(x + sign * 176, 557, 11, 34, 0, 0, circle)
      ctx.fill()
      ctx.strokeStyle = '#9babb4'
      ctx.lineWidth = 2
      ctx.stroke()
    }
  }
  for (const x of [250, 750]) {
    label(ctx, blue, 'SPACEX', x, 300, 137, 68)
  }
}

function dragonTrim(d: Details, yaw: number) {
  const place = (part: THREE.BufferGeometry, color: string) => {
    d.add(part.rotateX(-0.29).translate(0, 0.966, 0.302).rotateY(yaw), color)
  }
  place(new THREE.SphereGeometry(1, 32, 24).scale(0.101, 0.19, 0.094), white)
  // Sample the painted recess on the same curved surface to keep the bezel clean in close-ups.
  for (const inset of [false, true]) {
    const shape = new THREE.PlaneGeometry(1, 1, 16, 16)
    const points = shape.attributes.position
    for (let i = 0; i < points.count; i++) {
      const v = points.getY(i) + 0.5
      const y = (v - 0.5) * (inset ? 0.98 : 1.06) - 0.168
      const x = points.getX(i) * (1.04 + 0.45 * v) * (inset ? 0.94 : 1)
      const z = Math.sqrt(1 - x * x - y * y)
      points.setXYZ(i, x * 0.101, y * 0.19, z * 0.094 + (inset ? 0.004 : 0.002))
    }
    shape.computeVertexNormals()
    place(shape, inset ? carbon : metal)
  }
  for (const sign of [-1, 1]) {
    const center = new THREE.Vector3(sign * 0.032, -0.031, 0.094)
    const outward = new THREE.Vector3(sign * 0.31, -0.09, 0.942).normalize()
    const circle = new THREE.CircleGeometry(0.021, 16)
    const rim = new THREE.TorusGeometry(0.021, 0.003, 5, 16)
    for (const part of [circle, rim]) {
      part.lookAt(outward).translate(center.x, center.y, center.z)
      place(part, part === rim ? '#899194' : '#090c12')
    }
  }
}

function crewDragon(payload: THREE.Group) {
  heatShield(payload)
  const map = paint(1536, 640, dragonWindows)
  shell(
    payload,
    [
      [0.747, 0.348],
      [0.775, 0.357],
      [0.854, 0.355],
      [0.96, 0.346],
      [1.035, 0.332],
      [1.18, 0.289],
      [1.298, 0.252],
      [1.334, 0.234],
    ],
    new THREE.MeshStandardMaterial({ map, color: map ? '#fff' : white, roughness: 0.44, metalness: 0.16 }),
  )
  const d = new Details()
  d.drum(graphite, 0.748, 0.765, 0.353, 0.355)
  d.drum(frost, 0.765, 0.782, 0.358)
  d.drum(metal, 1.317, 1.331, 0.243, 0.236)
  d.drum(graphite, 1.329, 1.342, 0.234)
  d.drum('#73808b', 1.341, 1.358, 0.207)
  d.drum(carbon, 1.357, 1.375, 0.177)
  d.drum(frost, 1.374, 1.402, 0.143)
  d.drum(graphite, 1.4, 1.408, 0.118)
  d.drum('#76848a', 1.406, 1.409, 0.091)
  d.drum('#46535e', 1.408, 1.411, 0.069)
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6
    d.box(metal, [0.037, 0.025, 0.02], radial(0.157, a, 1.378), a)
    d.box(graphite, [0.024, 0.012, 0.023], radial(0.191, a, 1.363), a)
    if (i % 3 === 0) d.box(gold, [0.026, 0.019, 0.025], radial(0.157, a, 1.394), a)
  }
  for (const yaw of [pi / 2, -pi / 2]) dragonTrim(d, yaw)
  d.box(graphite, [0.065, 0.061, 0.104], [0.222, 1.331, 0])
  d.box(metal, [0.041, 0.037, 0.137], [0.246, 1.342, 0])
  d.attach(payload)

  const beacon = new THREE.SphereGeometry(0.011, 10, 8)
  const lamp = new THREE.MeshBasicMaterial({ color: '#78ffd0' })
  for (const a of [-0.701, 0.701, pi - 0.701, pi + 0.701]) {
    const light = new THREE.Mesh(beacon, lamp)
    light.position.set(...radial(0.343, a, 0.98))
    payload.add(light)
  }

  // The cover pivots outside the shell, so the collar stays fixed while the cap clears the port.
  const hinge = group(payload, 'Nose hinge', 1.34)
  hinge.position.x = 0.244
  const cap = group(hinge, 'Nose cap')
  cap.position.x = -0.244
  const hood = skin('#f4f4f1', [474, 877], (ctx) => stripe(ctx, '#c9d0d5', 928, 72), 256)
  const dome: Point[] = [
    [0, 0.234],
    [0.038, 0.215],
    [0.096, 0.182],
    [0.158, 0.133],
    [0.196, 0.084],
    [0.214, 0.041],
    [0.22, 0],
  ]
  shell(cap, dome, hood)
  const inner: Point[] = dome.map(([y, r]) => [y * 0.92, r * 0.93])
  cap.add(
    new THREE.Mesh(
      profile(inner),
      new THREE.MeshStandardMaterial({
        color: '#607282',
        side: THREE.BackSide,
        metalness: 0.22,
        roughness: 0.47,
      }),
    ),
  )
  d.add(new THREE.TorusGeometry(0.226, 0.008, 8, 48).rotateX(pi / 2), metal)
  d.add(new THREE.TorusGeometry(0.135, 0.006, 6, 40).rotateX(pi / 2).translate(0, 0.126, 0), frost)
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4
    d.beam(metal, 0.005, radial(0.217, a, 0.002), radial(0.135, a, 0.126))
    d.beam(graphite, 0.005, radial(0.135, a, 0.126), radial(0.025, a, 0.189))
  }
  d.attach(cap)
  return (amount: number) => {
    hinge.rotation.z = -2.31 * THREE.MathUtils.smoothstep(amount, 0, 1)
  }
}

export function buildVehicle(id: VehicleId, crew = false): VehicleModel {
  const root = new THREE.Group()
  root.name = id
  const stageBases = { falcon: [0, 5.9], soyuz: [0, 0, 5.9], pslv: [0, 4, 6.1, 7.05] }[id]
  const stages = stageBases.map((base, i) => group(root, 'Stage ' + (i + 1), base))
  const dragon = id === 'falcon' && crew
  const legs = id === 'falcon' ? falcon(stages, dragon) : { legs: [], setLegs: () => {} }
  const boosters = id === 'soyuz' ? soyuz(stages) : id === 'pslv' ? pslv(stages) : []
  const base = { falcon: 7.8, soyuz: 7.65, pslv: 7.68 }[id]
  const fairings = dragon ? [] : fairing(root, id, base)
  const payload = dragon
    ? group(root, 'Crew Dragon Endeavour', crewBase)
    : group(root, missions[id], base + (id === 'falcon' ? 0.11 : 0.15))
  const trunk = dragon ? group(payload, 'Dragon trunk') : null
  if (trunk) dragonTrunk(trunk)
  const setPanels = dragon ? crewDragon(payload) : satellite(payload, id)
  return { root, stages, stageBases, boosters, fairings, payload, trunk, ...legs, setPanels }
}
