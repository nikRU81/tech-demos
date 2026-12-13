import { preparedFinish } from '../prepared'
import {
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Shape,
  Vector2,
  Vector3,
} from 'three'
import { clamp, radians } from '@/kit/math'
import { aft, bodyRadius, forward, hatch, noseBase, radius, shipHeight, support } from './dimensions'
import { plating, wingCoating } from '@/kit/finish'
import { radial, Structure, turn } from '@/kit/structures'

const silver = 0xd1d5d6
const pipe = 0x8c949b
const collar = 0x444852
const carbon = 0x242729
const lining = 0x0f151a
const accent = 0xe48a49
const facets = 96
const slot = { ...hatch, half: Math.round((hatch.halfAngle * facets) / 360) }
const arc = (slot.half * turn) / facets
const finAngles = [0, Math.PI * 0.5, -Math.PI * 0.5]

type Profile = [number, number][]

function hull(seed: number, upper: boolean) {
  const profile: Profile = upper
    ? [
        [4.36, 0],
        [radius, 0.06],
        [radius, slot.bottom],
        [radius, slot.top],
        [radius, noseBase],
      ]
    : [
        [4.4, 0.9],
        [radius, 1.03],
        [radius, 66.55],
        [4.32, 66.66],
      ]
  if (upper) {
    for (let i = 1; i <= 27; i++) {
      const y = noseBase + ((shipHeight - noseBase - 0.28) * i) / 27
      profile.push([bodyRadius(y), y])
    }
    profile.push([0.16, shipHeight - 0.08], [0, shipHeight])
  }
  const geometry = new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    facets,
    -Math.PI,
  )
  const { position, uv } = geometry.attributes
  const height = profile.at(-1)![1] - profile[0][1]
  for (let i = 0; i < position.count; ++i) {
    uv.setY(i, (position.getY(i) - profile[0][1]) / height)
    if (upper) {
      const y = position.getY(i)
      const sector = uv.getX(i)
      const angle = 360 * Math.min(sector, 1 - sector)
      const edge = y >= 39.5 ? 128 : 105
      const tile =
        y > 51.6
          ? angle / 740
          : angle <= edge
            ? angle / (4 * edge)
            : 0.25 + (angle - edge) / (4 * (180 - edge))
      uv.setX(i, sector > 0.5 ? 1 - tile : tile)
    }
  }
  if (upper) {
    const index = geometry.index!.array
    const stride = 6 * (profile.length - 1)
    const face = 6 * profile.findIndex(([, y]) => y === slot.bottom)
    const kept: number[] = []
    for (let sector = 0; sector < facets; ++sector) {
      const first = sector * stride
      const last = first + stride
      const atSlot = sector >= facets / 2 - slot.half && sector < facets / 2 + slot.half
      for (let i = first; i < last; ++i) {
        if (atSlot && i >= first + face && i < first + face + 6) continue
        kept.push(index[i])
      }
    }
    geometry.setIndex(kept)
  }
  const skin = new Mesh(geometry, preparedFinish(upper ? 'upper' : 'lower') ?? plating(seed, upper))
  skin.name = 'shell'
  return skin
}

function bells(stage: Group, upper: boolean) {
  const profile: Profile = [
    [0, 0.55],
    [0.44, 0.55],
    [0.83, 0.29],
    [0.93, 0.04],
    [0.93, 0],
    [1, 0],
    [1, 0.08],
    [0.968, 0.08],
    [0.9, 0.33],
    [0.66, 0.76],
    [0.45, 1],
  ]
  const geometry = new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    upper ? 24 : 12,
  )
  const colors: number[] = []
  const paint = new Color()
  for (let i = 0; i < geometry.attributes.position.count; ++i) {
    const row = i % profile.length
    paint.setHex(row < 4 ? 0x090c12 : row < 7 ? silver : collar)
    colors.push(paint.r, paint.g, paint.b)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const material = new MeshStandardMaterial({ vertexColors: true, metalness: 0.48, roughness: 0.46 })
  const mesh = new InstancedMesh(geometry, material, upper ? 6 : 33)
  let index = 0
  const ring = (n: number, r: number, lip: number, offset = 0) => {
    const matrix = new Matrix4().makeScale(lip, upper ? 1.52 : 1.1, lip)
    for (let i = 0; i < n; ++i) {
      matrix.setPosition(...radial(r, offset + (i * turn) / n, 0))
      mesh.setMatrixAt(index++, matrix)
    }
  }
  if (upper) {
    ring(3, 2.96, 1.13)
    ring(3, 1.16, 0.58, Math.PI / 3)
  } else {
    ring(20, 3.84, 0.58)
    ring(10, 2.34, 0.58)
    ring(3, 0.86, 0.58)
  }
  stage.add(mesh)
}

function supports(frame: Structure, height: number) {
  for (const side of [-1, 1]) {
    if (height === support.ship) {
      frame.box([side * 4.7, height + 0.075, 0], [0.48, 0.15, 0.72], carbon)
      for (let band = 0; band < 4; band++) {
        const h = 0.7 - band * 0.18
        frame.box([side * (4.52 + band * 0.1), height + 0.15 + h / 2, 0], [0.12, h, 0.67], lining)
      }
      continue
    }
    frame.box([side * 4.57, height + 0.42, 0], [0.32, 1.66, 1.29], collar)
    frame.box([side * 5.1, height + 0.22, 0], [1.3, 0.44, 0.8], silver)
    frame.box([side * 5.72, height + 0.24, 0], [0.06, 0.43, 0.84], accent)
    for (const z of [-0.28, 0.28]) {
      frame.span([side * 4.58, height + 1.19, z], [side * 5.51, height + 0.33, z], 0.18, pipe)
    }
  }
}

function gridFins(booster: Group, frame: Structure) {
  const pivots: Group[] = []
  for (const yaw of finAngles) {
    frame.box(radial(4.59, yaw, 65.15), [1.56, 2.02, 0.49], collar, yaw)
    frame.span(radial(4.52, yaw, 64.2), radial(5.68, yaw, 65.15), 0.65, pipe, true)
    const mount = new Group()
    mount.position.set(...radial(5.3, yaw, 65.15))
    mount.rotation.y = yaw
    const pivot = new Group()
    const grille = new Structure()
    for (const side of [-1, 1]) {
      grille.box([side * 1.75, 0, 1.8], [0.21, 1.15, 3.65], carbon)
      grille.box([0, 0, 1.8 + side * 1.75], [3.68, 1.15, 0.21], carbon)
      grille.box([side * 1.75, 0.58, 1.8], [0.21, 0.06, 3.65], pipe)
      grille.box([0, 0.58, 1.8 + side * 1.75], [3.68, 0.06, 0.21], pipe)
    }
    for (let j = 1; j < 8; ++j) {
      const d = (j / 8 - 0.5) * 3.5
      grille.box([d, 0, 1.8], [0.08, 1.05, 3.47], collar)
      grille.box([0, 0, 1.8 + d], [3.47, 1.05, 0.08], collar)
    }
    grille.build(pivot, 0.48, 0.4, false)
    mount.add(pivot)
    booster.add(mount)
    pivots.push(pivot)
  }
  return pivots
}

function boosterDetails(booster: Group) {
  const frame = new Structure()
  const hoops = new Structure()
  supports(frame, support.booster)
  const fins = gridFins(booster, frame)
  for (const [y, r, h, tint] of [
    [1.06, 4.68, 0.27, carbon],
    [2.03, 4.79, 0.23, collar],
    [2.36, 4.78, 0.23, silver],
    [7.5, 4.58, 0.38, pipe],
    [10.9, 4.6, 0.24, pipe],
    [11.2, 4.59, 0.07, silver],
    [12.7, 4.58, 0.24, pipe],
    [54.13, 4.59, 0.25, pipe],
    [57.71, 4.62, 0.19, collar],
    [57.94, 4.65, 0.18, silver],
    [60.35, 4.59, 0.18, pipe],
    [64.35, 4.58, 0.21, collar],
    [66.63, 4.59, 0.52, carbon],
    [66.97, 4.69, 0.18, silver],
    [69.29, 3.9, 4.48, lining],
    [71.7, 4.58, 0.78, carbon],
    [72.16, 4.63, 0.16, silver],
    [72.27, 4.54, 0.06, carbon],
  ])
    hoops.cylinder([0, y, 0], r, h, tint)
  for (let i = 0; i < 36; ++i) {
    const a = (turn * i) / 36
    frame.box(radial(4.4, a, 69.23), [0.39, 4.4, 0.28], i % 3 === 0 ? silver : pipe, a)
    frame.box(radial(4.55, a, 69.23), [0.18, 4.4, 0.09], silver, a)
    frame.box(radial(4.59, a, 65.89), [0.48, 0.86, 0.09], i % 4 === 0 ? collar : pipe, a)
    frame.box(radial(4.65, a, 5.32), [0.14, 6.37, 0.28], i % 2 === 0 ? silver : pipe, a)
    frame.box(radial(4.66, a, 9.3), [0.24, 1.65, 0.32], pipe, a)
    frame.box(radial(4.71, a, 9.44), [0.28, 0.21, 0.43], collar, a)
    frame.box(radial(4.73, a, 56.93), [0.17, 1.52, 0.31], silver, a)
  }
  for (const a of [-1.87, -0.55, 0.71, 2.08, 2.76]) {
    frame.box(radial(4.58, a, 33.78), [0.66, 54, 0.34], pipe, a)
    frame.box(radial(4.75, a, 33.78), [0.5, 54, 0.13], silver, a)
    frame.cylinder(radial(4.71, a - 0.087, 33.78), 0.105, 54, collar)
    frame.cylinder(radial(4.73, a + 0.076, 33.78), 0.09, 54, pipe)
    for (let j = 0; j < 13; ++j) {
      frame.box(radial(4.76, a, 8.5 + j * 4.23), [1.05, 0.14, 0.23], j % 3 ? silver : collar, a)
    }
    frame.span(radial(4.71, a, 60.75), radial(4.29, a, 62.3), 0.44, pipe, true)
  }
  frame.build(booster, 0.48, 0.4, false, 8)
  hoops.build(booster, 0.49, 0.39, false, 48)
  return fins
}

function flap(ship: Group, frame: Structure, side: number, front: boolean, coating: MeshStandardMaterial) {
  const profile = front ? forward : aft
  const { hingeLow, hingeHigh, tipLow, tipHigh, reach } = profile
  const root = bodyRadius(hingeLow)
  const inset = root - bodyRadius(hingeHigh)
  const length = hingeHigh - hingeLow
  const yaw = front ? radians(8) : 0
  const mount = new Group()
  mount.position.set(side * root * Math.cos(yaw), hingeLow, root * Math.sin(yaw))
  mount.rotation.y = -side * yaw
  const pivot = new Group()
  pivot.name = front ? 'forward-flap' : 'aft-flap'
  mount.add(pivot)
  ship.add(mount)
  const axis = new Vector3(-side * inset, length, 0).normalize()
  const contour = [
    new Vector2(0, 0),
    new Vector2(side * (reach - 0.08), tipLow - hingeLow + 0.08),
    new Vector2(side * (reach - 0.08), tipHigh - hingeLow - 0.05),
    new Vector2(-side * inset, length - 0.09),
  ]
  const depth = front ? 0.23 : 0.44
  const geometry = new ExtrudeGeometry(new Shape(contour), {
    depth,
    bevelSize: 0.075,
    bevelThickness: 0.095,
    bevelSegments: 2,
  })
  geometry.translate(0, 0, -depth / 2)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const x = side * position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    const u = clamp((x + inset + 0.15) / (reach + inset + 0.3), 0, 1)
    const v = (y + hingeLow - tipLow + 0.3) / (hingeHigh - tipLow + 0.6)
    position.setZ(i, z * (1 - 0.44 * clamp(x / reach, 0, 1)))
    uv.setXY(i, (front && z > 0 ? 0 : 0.5) + u * 0.5, clamp(v, 0, 1))
  }
  geometry.computeVertexNormals()
  pivot.add(new Mesh(geometry, coating))
  const edging = new Structure()
  for (let i = 0; i < 3; i++) {
    const p = contour[i],
      q = contour[i + 1]
    edging.span([p.x, p.y, 0], [q.x, q.y, 0], i === 1 ? 0.18 : 0.25, carbon, true)
  }
  edging.build(pivot, 0.19, 0.7, false, 8)
  const along = (f: number): [number, number, number] => {
    const span = root - inset * f
    return [side * span * Math.cos(yaw), hingeLow + f * length, span * Math.sin(yaw)]
  }
  frame.span(along(0), along(1), front ? 0.43 : 0.68, carbon, true)
  const hinges = front ? 3 : 4
  for (let i = 0; i < hinges; i++) {
    const f = (i + 0.5) / hinges
    const d = (front ? 0.15 : 0.24) / length
    frame.span(along(f - d), along(f + d), front ? 0.5 : 0.77, collar, true)
  }
  return { pivot, axis, side, forward: front }
}

function dispenser(ship: Group, frame: Structure) {
  const { center, top, bottom } = slot
  const x = radius * Math.sin(arc)
  const z = radius * Math.cos(arc)
  const h = top - bottom
  const edge = (turn * radius) / facets
  for (const side of [-1, 1]) {
    frame.box([side * x, center, z - 0.76], [0.13, h, 1.6], collar)
    frame.box([side * x, center, z], [0.14, h + 0.18, 0.16], silver, side * arc)
    for (let i = -slot.half; i < slot.half; i++) {
      const a = ((i + 0.5) * turn) / facets
      frame.box(radial(radius, a, center + side * (h / 2 + 0.05)), [edge + 0.015, 0.1, 0.17], collar, a)
      frame.box(
        radial(radius + 0.065, a, center + side * (h / 2 + 0.11)),
        [edge + 0.015, 0.042, 0.06],
        silver,
        a,
      )
      if (i % 2 === 0) frame.box(radial(radius + 0.01, a, 32.8), [0.075, 0.68, 0.045], carbon, a)
    }
  }
  frame.box([0, center, 0.95], [2 * x, h + 0.22, 0.12], lining)
  for (const y of [top + 0.05, bottom - 0.05]) {
    frame.box([0, y, 1.74], [2 * x, 0.1, 1.57], carbon)
    frame.box([0, y, 3.08], [5.4, 0.1, 1.12], carbon)
  }
  const shutter = new Mesh(
    new LatheGeometry(
      [new Vector2(radius + 0.02, bottom), new Vector2(radius + 0.02, top)],
      slot.half * 2,
      -arc,
      arc * 2,
    ),
    new MeshStandardMaterial({ color: 0x9ca5ad, metalness: 0.51, roughness: 0.39 }),
  )
  shutter.name = 'payload-hatch'
  ship.add(shutter)
  return shutter
}

export function createStack(seed: number) {
  const booster = new Group()
  const ship = new Group()
  booster.name = 'Super Heavy'
  ship.name = 'Starship'
  booster.add(hull(seed, false))
  ship.add(hull(seed + 849, true))
  bells(booster, false)
  bells(ship, true)
  const fins = boosterDetails(booster)
  const coating = preparedFinish('wing') ?? wingCoating(seed)
  const frame = new Structure()
  const hoops = new Structure()
  const flaps: ReturnType<typeof flap>[] = []
  for (const side of [-1, 1]) {
    flaps.push(flap(ship, frame, side, false, coating), flap(ship, frame, side, true, coating))
  }
  hoops.cylinder([0, 1.5, 0], 4.47, 0.2, carbon)
  for (const a of [-1.19, 1.09]) {
    frame.box(radial(4.55, a, 16.5), [0.39, 29, 0.19], pipe, a)
    frame.box(radial(4.63, a, 16.5), [0.22, 29, 0.13], silver, a)
    for (let j = 0; j < 9; j++) frame.box(radial(4.64, a, 4 + 3 * j), [0.48, 0.1, 0.18], collar, a)
  }
  supports(frame, support.ship)
  const shutter = dispenser(ship, frame)
  frame.build(ship, 0.47, 0.41, false, 10)
  hoops.build(ship, 0.46, 0.41, false, 48)
  function pose(time: number, fin: number, flap: number, bank: number, hatch: number) {
    const grid = clamp(fin, 0, 1)
    for (let i = 0; i < fins.length; ++i) {
      const trim = bank * Math.cos(finAngles[i]) * 0.24 + 0.026 * Math.sin(2 * time + i)
      fins[i].rotation.set((-(1 - grid) * Math.PI) / 2, 0, grid * trim)
    }
    for (const { pivot, axis, side, forward } of flaps) {
      const amount = clamp(flap + bank * side * (forward ? 0.32 : 0.22), 0, 1)
      pivot.quaternion.setFromAxisAngle(
        axis,
        -side * ((forward ? radians(14) : 0) + amount * (forward ? 0.96 : 1.22)),
      )
    }
    const open = clamp(hatch, 0, 1)
    shutter.position.z = -0.18 * clamp(open * 8, 0, 1)
    shutter.position.y = -1.05 * clamp((open - 0.125) / 0.875, 0, 1)
    shutter.visible = open < 1
  }
  pose(0, 0, 0, 0, 0)
  return { booster, ship, pose }
}
