import {
  compose,
  mat4Mul,
  mat4RotateX,
  mat4RotateY,
  mat4Translate,
} from '../math'
import {
  boxMesh,
  cylinderMesh,
  discMesh,
  gearMesh,
  gearPitchRadius,
  hairspringMesh,
  spokedGearMesh,
  planeMesh,
  screwMesh,
  sphereMesh,
  torusMesh,
  type GearSpec,
} from '../mesh'
import type { DrawItem, SceneDef, SceneFrame } from '../types'

const MODULE = 0.062

const BARREL: GearSpec = { teeth: 48, module: MODULE, thickness: 0.14, bore: 0.16 }
const CENTER: GearSpec = { teeth: 40, module: MODULE, thickness: 0.12, bore: 0.11 }
const THIRD: GearSpec = { teeth: 32, module: MODULE, thickness: 0.11, bore: 0.1 }
const FOURTH: GearSpec = { teeth: 28, module: MODULE, thickness: 0.1, bore: 0.09 }
const ESCAPE: GearSpec = { teeth: 15, module: MODULE * 0.95, thickness: 0.08, bore: 0.07 }
const PINION_C: GearSpec = { teeth: 12, module: MODULE, thickness: 0.12, bore: 0.06 }
const PINION_T: GearSpec = { teeth: 10, module: MODULE, thickness: 0.11, bore: 0.055 }
const PINION_F: GearSpec = { teeth: 9, module: MODULE, thickness: 0.1, bore: 0.05 }
const PINION_E: GearSpec = { teeth: 8, module: MODULE * 0.92, thickness: 0.09, bore: 0.045 }

const MESH = {
  barrel: spokedGearMesh(BARREL, 6),
  center: spokedGearMesh(CENTER, 5),
  third: spokedGearMesh(THIRD, 5),
  fourth: spokedGearMesh(FOURTH, 4),
  escape: spokedGearMesh(ESCAPE, 3),
  pinionC: gearMesh(PINION_C),
  pinionT: gearMesh(PINION_T),
  pinionF: gearMesh(PINION_F),
  pinionE: gearMesh(PINION_E),
  plate: cylinderMesh(3.15, 0.08, 64),
  bench: planeMesh(14, 10),
  bridge: boxMesh(2.4, 0.07, 0.55),
  cock: boxMesh(1.1, 0.08, 0.7),
  screw: screwMesh(0.045, 0.12),
  jewel: sphereMesh(0.055, 12, 8),
  arbor: cylinderMesh(0.045, 0.42, 10),
  balance: torusMesh(0.62, 0.045, 28, 10),
  spoke: boxMesh(1.18, 0.03, 0.05),
  pallet: boxMesh(0.55, 0.04, 0.08),
  roller: discMesh(0.12, 16),
  spring: hairspringMesh(7.5, 0.08, 0.42, 0.012, 0),
}

function meshDistance(a: GearSpec, b: GearSpec): number {
  return gearPitchRadius(a) + gearPitchRadius(b)
}

function item(
  mesh: DrawItem['mesh'],
  model: DrawItem['model'],
  material: DrawItem['material'],
  albedo: DrawItem['albedo'],
  metallic: number,
  roughness: number,
  anisotropy = 0,
): DrawItem {
  return { mesh, model, material, albedo, metallic, roughness, anisotropy }
}

function gearPose(x: number, z: number, y: number, angle: number) {
  return compose([x, y, z], mat4RotateY(angle))
}

export function escapement(t: number): {
  balance: number
  escape: number
  pallet: number
} {
  const freq = 2.5
  const phase = t * freq * Math.PI * 2
  const swing = Math.sin(phase)
  const tick = Math.tanh(swing * 4.2)
  const balance = tick * 0.95
  const beat = Math.floor(t * freq * 2)
  const escape = beat * ((Math.PI * 2) / ESCAPE.teeth) * 0.5
  const pallet = Math.sign(swing) * 0.18
  return { balance, escape, pallet }
}

function build(t: number): SceneFrame {
  const esc = escapement(t)
  const barrelA = t * 0.18
  const centerA = -barrelA * (BARREL.teeth / PINION_C.teeth)
  const thirdA = -centerA * (CENTER.teeth / PINION_T.teeth)
  const fourthA = -thirdA * (THIRD.teeth / PINION_F.teeth)
  const escapeA = esc.escape

  const barrelP: [number, number] = [-1.55, 0.15]
  const centerP: [number, number] = [
    barrelP[0] + meshDistance(BARREL, PINION_C),
    barrelP[1] + 0.08,
  ]
  const thirdP: [number, number] = [
    centerP[0] + meshDistance(CENTER, PINION_T) * 0.92,
    centerP[1] - meshDistance(CENTER, PINION_T) * 0.38,
  ]
  const fourthP: [number, number] = [
    thirdP[0] + meshDistance(THIRD, PINION_F) * 0.2,
    thirdP[1] - meshDistance(THIRD, PINION_F) * 0.95,
  ]
  const escapeP: [number, number] = [
    fourthP[0] - meshDistance(FOURTH, PINION_E) * 0.85,
    fourthP[1] - meshDistance(FOURTH, PINION_E) * 0.35,
  ]
  const balanceP: [number, number] = [escapeP[0] - 1.05, escapeP[1] - 0.15]

  const items: DrawItem[] = []
  items.push(item(MESH.bench, mat4Translate(0, -0.42, 0), 'wood', [0.28, 0.16, 0.08], 0.02, 0.72))
  items.push(item(MESH.plate, mat4Translate(0, -0.02, 0), 'plate', [0.12, 0.14, 0.18], 0.84, 0.36, 0.3))

  const brass: [number, number, number] = [0.93, 0.7, 0.22]
  const steel: [number, number, number] = [0.72, 0.74, 0.78]
  items.push(item(MESH.barrel, gearPose(barrelP[0], barrelP[1], 0.08, barrelA), 'brass', brass, 0.9, 0.3, 0.55))
  items.push(item(MESH.pinionC, gearPose(centerP[0], centerP[1], 0.02, centerA), 'steel', steel, 0.94, 0.22, 0.7))
  items.push(item(MESH.center, gearPose(centerP[0], centerP[1], 0.12, centerA), 'brass', brass, 0.88, 0.32, 0.5))
  items.push(item(MESH.pinionT, gearPose(thirdP[0], thirdP[1], 0.04, thirdA), 'steel', steel, 0.94, 0.22, 0.7))
  items.push(item(MESH.third, gearPose(thirdP[0], thirdP[1], 0.13, thirdA), 'brass', brass, 0.88, 0.32, 0.5))
  items.push(item(MESH.pinionF, gearPose(fourthP[0], fourthP[1], 0.05, fourthA), 'steel', steel, 0.94, 0.22, 0.7))
  items.push(item(MESH.fourth, gearPose(fourthP[0], fourthP[1], 0.14, fourthA), 'brass', brass, 0.88, 0.3, 0.5))
  items.push(item(MESH.pinionE, gearPose(escapeP[0], escapeP[1], 0.06, escapeA), 'steel', steel, 0.94, 0.2, 0.65))
  items.push(item(MESH.escape, gearPose(escapeP[0], escapeP[1], 0.15, escapeA), 'steel', [0.7, 0.72, 0.76], 0.94, 0.2, 0.75))

  const balanceRot = mat4Mul(mat4RotateY(esc.balance), mat4RotateX(Math.PI / 2))
  items.push(item(MESH.balance, compose([balanceP[0], 0.28, balanceP[1]], balanceRot), 'brushed', steel, 0.94, 0.2, 0.85))
  items.push(item(MESH.spoke, compose([balanceP[0], 0.28, balanceP[1]], mat4RotateY(esc.balance)), 'brushed', steel, 0.94, 0.22, 0.8))
  items.push(
    item(
      MESH.spoke,
      compose([balanceP[0], 0.28, balanceP[1]], mat4RotateY(esc.balance + Math.PI / 2)),
      'brushed',
      steel,
      0.94,
      0.22,
      0.8,
    ),
  )
  items.push(
    item(
      MESH.spring,
      compose([balanceP[0], 0.34, balanceP[1]], mat4RotateY(esc.balance * 0.35)),
      'steel',
      [0.55, 0.62, 0.78],
      0.9,
      0.25,
      0.4,
    ),
  )
  items.push(
    item(
      MESH.pallet,
      compose(
        [(escapeP[0] + balanceP[0]) * 0.5, 0.18, (escapeP[1] + balanceP[1]) * 0.5],
        mat4RotateY(esc.pallet),
      ),
      'steel',
      steel,
      0.93,
      0.24,
      0.5,
    ),
  )
  items.push(item(MESH.roller, mat4Translate(balanceP[0], 0.2, balanceP[1]), 'steel', steel, 0.9, 0.3))

  items.push(item(MESH.bridge, mat4Translate(-0.2, 0.26, 0.55), 'brass', [0.78, 0.6, 0.26], 0.88, 0.34, 0.4))
  items.push(item(MESH.cock, mat4Translate(balanceP[0], 0.42, balanceP[1]), 'brass', [0.8, 0.62, 0.28], 0.88, 0.3, 0.35))
  items.push(item(MESH.bridge, compose([0.9, 0.24, -0.85], mat4RotateY(0.7)), 'brass', [0.76, 0.58, 0.24], 0.88, 0.34, 0.4))

  const jewels: Array<[number, number]> = [barrelP, centerP, thirdP, fourthP, escapeP, balanceP]
  for (const [x, z] of jewels) {
    items.push(item(MESH.jewel, mat4Translate(x, 0.2, z), 'ruby', [0.72, 0.08, 0.16], 0.15, 0.12))
    items.push(item(MESH.arbor, mat4Translate(x, 0.12, z), 'steel', steel, 0.95, 0.2, 0.6))
  }

  const screws: Array<[number, number]> = [
    [-2.35, 1.45],
    [2.25, 1.4],
    [-2.4, -1.5],
    [2.3, -1.45],
    [0.1, 2.25],
    [-0.15, -2.3],
  ]
  for (const [x, z] of screws) {
    items.push(item(MESH.screw, mat4Translate(x, 0.08, z), 'steel', steel, 0.96, 0.18, 0.4))
  }

  const camA = 0.35 + Math.sin(t * 0.12) * 0.08
  return {
    items,
    camera: {
      position: [Math.sin(camA) * 4.35, 3.05, Math.cos(camA) * 4.35],
      target: [-0.1, 0.12, 0],
      fovY: 0.6,
    },
    background: 'workshop',
    keyColor: [1.18, 0.94, 0.64],
    fillColor: [0.24, 0.28, 0.4],
    ambientSky: [0.3, 0.24, 0.16],
    ambientGround: [0.07, 0.05, 0.03],
  }
}

export const watchmakerScene: SceneDef = {
  id: 'watchmaker',
  title: 'Хронометр',
  duration: 24,
  fps: 60,
  defaultCamera: {
    position: [1.55, 3.05, 4.05],
    target: [-0.1, 0.12, 0],
    fovY: 0.6,
  },
  build,
}
