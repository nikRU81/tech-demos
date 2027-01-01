import {
  compose,
  mat4Mul,
  mat4RotateX,
  mat4RotateY,
  mat4RotateZ,
  mat4Translate,
} from '../math'
import {
  boxMesh,
  cylinderMesh,
  hexPrismMesh,
  mergeMeshes,
  sphereMesh,
  torusMesh,
  translateMesh,
} from '../mesh'
import type { DrawItem, SceneDef, SceneFrame } from '../types'

const HULL = cylinderMesh(1.15, 5.6, 36)
const RING = torusMesh(1.18, 0.045, 28, 8)
const NOSE = cylinderMesh(0.72, 1.1, 24)
const TILE = hexPrismMesh(0.17, 0.045)
const TRUSS = boxMesh(0.08, 0.08, 2.4)
const WING = boxMesh(2.6, 0.03, 0.85)
const PANEL = boxMesh(0.38, 0.012, 0.38)
const ARM_A = cylinderMesh(0.07, 1.3, 10)
const ARM_B = cylinderMesh(0.055, 1.1, 10)
const JOINT = sphereMesh(0.1, 10, 8)
const EARTH = sphereMesh(7.4, 48, 32)
const DOCK = cylinderMesh(0.38, 0.35, 16)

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

function tileField(): DrawItem['mesh'] {
  const tiles = []
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 7; col++) {
      const z = -2.2 + row * 0.42
      const y = -0.55 + col * 0.28 + (row % 2) * 0.14
      const x = -1.16
      tiles.push(translateMesh(TILE, [x, y, z]))
    }
  }
  return mergeMeshes(tiles)
}

const TILES = tileField()

function build(t: number): SceneFrame {
  const items: DrawItem[] = []
  const hullSteel: [number, number, number] = [0.58, 0.6, 0.63]
  items.push(item(HULL, mat4RotateX(Math.PI / 2), 'hull', hullSteel, 0.9, 0.26, 0.4))
  items.push(item(NOSE, compose([0, 0, 3.2], mat4RotateX(Math.PI / 2)), 'hull', [0.54, 0.56, 0.59], 0.92, 0.22, 0.35))
  for (let i = 0; i < 7; i++) {
    const z = -2.4 + i * 0.8
    items.push(item(RING, compose([0, 0, z], mat4RotateX(Math.PI / 2)), 'hull', [0.5, 0.52, 0.55], 0.92, 0.24, 0.4))
  }
  items.push(item(TILES, mat4Translate(0, 0, 0), 'tile', [0.05, 0.05, 0.055], 0.18, 0.7))
  items.push(item(DOCK, compose([0, 0, -3.05], mat4RotateX(Math.PI / 2)), 'truss', [0.45, 0.47, 0.5], 0.85, 0.35))
  items.push(item(TRUSS, mat4Translate(1.7, 0.15, -1.4), 'truss', [0.4, 0.42, 0.46], 0.8, 0.4))
  items.push(item(TRUSS, compose([1.7, 0.15, 0.2], mat4RotateY(0.4)), 'truss', [0.4, 0.42, 0.46], 0.8, 0.4))
  items.push(item(WING, mat4Translate(3.3, 0.2, -0.6), 'solar', [0.08, 0.12, 0.28], 0.35, 0.42))
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 2; j++) {
      items.push(
        item(
          PANEL,
          mat4Translate(2.3 + i * 0.48, 0.23, -0.85 + j * 0.48),
          'solar',
          [0.12, 0.22, 0.48],
          0.55,
          0.28,
        ),
      )
    }
  }

  const armSwing = Math.sin(t * 0.35) * 0.35
  const shoulder = compose([1.15, 0.55, 1.1], mat4RotateZ(0.6 + armSwing))
  items.push(item(JOINT, mat4Translate(1.15, 0.55, 1.1), 'steel', [0.7, 0.72, 0.74], 0.9, 0.25))
  items.push(item(ARM_A, mat4Mul(shoulder, mat4Translate(0, 0.65, 0)), 'steel', [0.68, 0.7, 0.73], 0.9, 0.26, 0.4))
  const elbow = mat4Mul(shoulder, mat4Mul(mat4Translate(0, 1.3, 0), mat4RotateX(0.7 + armSwing * 0.5)))
  items.push(item(JOINT, elbow, 'steel', [0.7, 0.72, 0.74], 0.9, 0.25))
  items.push(item(ARM_B, mat4Mul(elbow, mat4Translate(0, 0.55, 0)), 'steel', [0.66, 0.68, 0.7], 0.9, 0.26, 0.4))

  items.push(item(EARTH, mat4Translate(-2.4, -9.6, -6.5), 'earth', [0.12, 0.28, 0.55], 0.05, 0.7))

  const orbit = t * 0.08
  return {
    items,
    camera: {
      position: [Math.sin(orbit) * 7.4 + 1.2, 2.1 + Math.sin(t * 0.11) * 0.25, Math.cos(orbit) * 7.4],
      target: [0.3, 0.1, 0],
      fovY: 0.7,
    },
    background: 'orbit',
    keyColor: [1.22, 1.14, 1.0],
    fillColor: [0.22, 0.36, 0.72],
    ambientSky: [0.08, 0.1, 0.16],
    ambientGround: [0.12, 0.2, 0.38],
  }
}

export const orbitalScene: SceneDef = {
  id: 'orbital-foundry',
  title: 'Орбитальная верфь',
  duration: 40,
  fps: 60,
  defaultCamera: {
    position: [6.2, 2.1, 4.4],
    target: [0.3, 0.1, 0],
    fovY: 0.7,
  },
  build,
}
