import {
  AmbientLight,
  Color,
  Group,
  Mesh,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import {
  boil,
  clay,
  claySet,
  eye,
  frame,
  op,
  piece,
  sd,
  setupRenderer,
  type Bounds,
  type ClayOptions,
  type ClaySet,
  type LightName,
  type Shape,
} from 'claymation/kit'
import { canSpell, text } from 'claymation/text'
import { clayLens, type ClayLens } from 'claymation/post'
import type {
  ClayMaterialSettings,
  ClayPart,
  PartKind,
  PresetId,
  StudioDocument,
  TitleSettings,
} from './types.ts'

export type ClayWorld = {
  scene: Scene
  camera: PerspectiveCamera
  renderer: WebGLRenderer
  set: ClaySet
  lens: ClayLens | null
  root: Group
  pickables: Mesh[]
}

function clayOptions(material: ClayMaterialSettings): ClayOptions {
  return {
    detail: material.detail,
    prints: material.prints,
    shine: material.shine,
    boil: material.boil,
    hand: 1,
    scale: 4.2,
  }
}

function boundsFor(size: number): Bounds {
  const pad = size * 1.8 + 0.12
  return [-pad, -0.08, -pad, pad, pad * 1.6, pad]
}

function shapeFor(kind: PartKind, size: number, blend: number): Shape {
  const r = Math.max(0.04, size)
  const body = baseShape(kind, r)
  if (kind === 'box') {
    return body
  }
  const thumb = sd.sphere(r * 0.42, r * 0.72, r * 0.18, r * 0.28)
  return op.blend(Math.max(0.01, blend), body, thumb)
}

function baseShape(kind: PartKind, r: number): Shape {
  switch (kind) {
    case 'sphere':
      return sd.sphere(0, r, 0, r)
    case 'ellipsoid':
      return sd.ellipsoid(0, r * 0.85, 0, r * 1.15, r * 0.85, r)
    case 'capsule':
      return sd.capsule([0, r * 0.35, 0], [0, r * 1.7, 0], r * 0.55, r * 0.42)
    case 'box':
      return sd.box(0, r * 0.55, 0, r, r * 0.55, r * 0.8, Math.max(0.03, r * 0.18))
    case 'torus':
      return sd.torus(0, r * 0.55, 0, r * 0.85, r * 0.28)
    case 'cylinder':
      return sd.cylinder(0, r * 0.9, 0, r * 0.75, r * 0.9, Math.max(0.03, r * 0.16))
    case 'cone':
      return sd.cone(0, 0.02, 0, r, r * 0.25, r * 1.6, Math.max(0.03, r * 0.12))
    case 'drop':
      return sd.drop(0, r * 0.2, 0, r * 0.7, r * 0.12, r * 1.5)
    default: {
      const exhaustive: never = kind
      throw new Error(`Неизвестная форма: ${exhaustive}`)
    }
  }
}

export function sculptPart(part: ClayPart, material: ClayMaterialSettings, blend: number): Mesh {
  const shape = shapeFor(part.kind, part.size, blend)
  const mesh = piece(shape, boundsFor(part.size), part.color, {
    seed: part.id.length * 13 + part.kind.length,
    lumps: 0.85,
    dents: 2,
    detail: 20,
    material: clayOptions(material),
    floor: 0,
  })
  mesh.userData.partId = part.id
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export function applyPartTransform(mesh: Mesh, part: ClayPart): void {
  const squish = Math.max(0.55, Math.min(1.45, part.squish))
  const width = 1 / Math.sqrt(squish)
  mesh.position.set(part.position.x, part.position.y, part.position.z)
  mesh.rotation.set(part.rotation.x, part.rotation.y, part.rotation.z)
  mesh.scale.set(part.scale.x * width, part.scale.y * squish, part.scale.z * width)
}

export function paintPart(mesh: Mesh, color: number, material: ClayMaterialSettings): void {
  mesh.material = clay(color, clayOptions(material))
}

function disposeObject(root: Group): void {
  root.traverse((node) => {
    if (node instanceof Mesh) {
      node.geometry.dispose()
      const materials = Array.isArray(node.material) ? node.material : [node.material]
      for (const material of materials) {
        material.dispose()
      }
    }
  })
}

export function rebuildClayRoot(world: ClayWorld, document: StudioDocument): void {
  disposeObject(world.root)
  world.root.clear()
  world.pickables = []

  for (const part of document.parts) {
    const mesh = sculptPart(part, document.material, document.blend)
    applyPartTransform(mesh, part)
    world.root.add(mesh)
    world.pickables.push(mesh)
  }

  if (document.presetId === 'character') {
    const head = world.pickables.find((mesh) => mesh.userData.partId === 'head')
    for (const side of [-1, 1]) {
      const pupil = eye(0.05)
      pupil.position.set(side * 0.08, 0.28, 0.2)
      pupil.userData.partId = 'head'
      if (head) {
        head.add(pupil)
      } else {
        world.root.add(pupil)
      }
    }
  }

  if (document.presetId === 'titles') {
    const letters = buildTitleGroup(document.titles, document.material)
    letters.position.set(-0.08, 0.12, 0.02)
    world.root.add(letters)
  }

  frameClayCamera(world, document.presetId)
}

export function buildTitleGroup(titles: TitleSettings, material: ClayMaterialSettings): Group {
  const group = new Group()
  group.name = 'clay-titles'
  const source = titles.text.trim() || 'CLAY'
  const spellable = canSpell(source) ? source : source.replace(/[^\u0000-\u007f]/g, '') || 'CLAY'
  const word = text(spellable, titles.colors, {
    size: 0.4,
    style: titles.style,
    weight: titles.weight,
    depth: titles.depth,
    wobble: 0.85,
    material: clayOptions(material),
    detail: 26,
  })
  word.position.set(0, 0, 0)
  group.add(word)
  return group
}

export function applyDocumentPose(world: ClayWorld, parts: ClayPart[], frameIndex: number): void {
  const byId = new Map(parts.map((part) => [part.id, part]))
  for (const mesh of world.pickables) {
    const id = mesh.userData.partId as string | undefined
    const part = id ? byId.get(id) : undefined
    if (part) {
      applyPartTransform(mesh, part)
    }
  }
  boil(frameIndex)
}

export function applyLight(world: ClayWorld, light: LightName): void {
  world.set.setLight(light)
  world.renderer.toneMappingExposure = world.set.exposure
}

export function createClayWorld(canvas: HTMLCanvasElement, width: number, height: number): ClayWorld {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
  })
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5))
  renderer.setSize(width, height, false)

  const scene = new Scene()
  scene.background = new Color(0x1a120e)
  const camera = new PerspectiveCamera(30, width / Math.max(1, height), 0.25, 80)
  frame(camera, width / Math.max(1, height), {
    target: [0, 0.55, 0],
    dir: [0.18, 0.42, 1],
    width: 4.4,
    height: 2.6,
  })

  const set = claySet(scene, {
    backdrop: 0xe9cdb4,
    size: 5.4,
    light: 'studio',
    lampSize: 0.12,
  })
  setupRenderer(renderer, set)
  scene.add(new AmbientLight(0xfff1e2, 0.12))

  const lens = clayLens(renderer, scene, camera, {
    focus: 0.5,
    band: 0.22,
    blur: 2.2,
    vignette: 0.26,
    grain: 0.028,
  })

  const root = new Group()
  root.name = 'clay-root'
  scene.add(root)

  return { scene, camera, renderer, set, lens, root, pickables: [] }
}

export function frameClayCamera(world: ClayWorld, presetId: PresetId): void {
  const aspect = world.camera.aspect
  switch (presetId) {
    case 'tabletop':
      frame(world.camera, aspect, {
        target: [0.42, 0.26, 0],
        dir: [0.18, 0.52, 1],
        width: 4.6,
        height: 2.45,
      })
      return
    case 'titles':
      frame(world.camera, aspect, {
        target: [0.38, 0.36, 0],
        dir: [0.06, 0.36, 1],
        width: 4.15,
        height: 2.2,
      })
      return
    case 'character':
      frame(world.camera, aspect, {
        target: [0, 0.72, 0],
        dir: [0.16, 0.28, 1],
        width: 2.5,
        height: 2.15,
      })
      return
    default: {
      const exhaustive: never = presetId
      throw new Error(`Неизвестная сцена: ${exhaustive}`)
    }
  }
}

export function resizeClayWorld(world: ClayWorld, width: number, height: number, presetId: PresetId = 'tabletop'): void {
  const aspect = width / Math.max(1, height)
  world.camera.aspect = aspect
  world.camera.updateProjectionMatrix()
  world.renderer.setSize(width, height, false)
  world.lens?.setSize()
  frameClayCamera(world, presetId)
}

export function renderClayWorld(world: ClayWorld, frameIndex: number): void {
  world.renderer.shadowMap.needsUpdate = true
  if (world.lens) {
    world.lens.render(frameIndex)
  } else {
    world.renderer.render(world.scene, world.camera)
  }
}

export function pickPartId(
  world: ClayWorld,
  ndcX: number,
  ndcY: number,
): string | null {
  const raycaster = new Raycaster()
  raycaster.setFromCamera(new Vector2(ndcX, ndcY), world.camera)
  const hits = raycaster.intersectObjects(world.pickables, false)
  const hit = hits[0]
  if (!hit) {
    return null
  }
  const id = hit.object.userData.partId
  return typeof id === 'string' ? id : null
}

export function snapshotPng(world: ClayWorld): string {
  renderClayWorld(world, 0)
  return world.renderer.domElement.toDataURL('image/png')
}

export function disposeClayWorld(world: ClayWorld): void {
  disposeObject(world.root)
  world.lens = null
  world.renderer.dispose()
}

export function cameraLookTarget(): Vector3 {
  return new Vector3(0, 0.55, 0)
}
