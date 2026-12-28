import {
  ACESFilmicToneMapping,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  FogExp2,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PointLight,
  Scene,
  type Material,
  type WebGLRenderer,
} from 'three'
import { computeSunDirection } from './clouds.ts'
import { clamp, hexToRgb, mixRgb, saturate } from './math.ts'
import type { MaterialId, RelightUniforms, RelightingRig, Rgb, SceneId, VfxUniforms } from './types.ts'

export const MATERIAL_LABELS: Record<MaterialId, string> = {
  metal: 'Шлифованный металл',
  basalt: 'Мокрый базальт',
  glass: 'Архитектурное стекло',
  concrete: 'Матовый бетон',
}

export function computeRelightingRig(
  sunElevation: number,
  sunAzimuth: number,
  relight: RelightUniforms,
  vfx: VfxUniforms,
): RelightingRig {
  const sunDirection = computeSunDirection(sunElevation, sunAzimuth)
  const day = saturate((sunElevation + 2) / 30)
  const sunset = saturate(1 - Math.abs(sunElevation - 6) / 12)
  const night = saturate((-sunElevation + 1) / 8)
  const keyColor = mixRgb(
    { r: 0.55, g: 0.62, b: 0.9 },
    mixRgb({ r: 1, g: 0.95, b: 0.86 }, { r: 1, g: 0.52, b: 0.22 }, sunset),
    day,
  )
  const vfxColor = hexToRgb(vfx.colorStart)
  const vfxBoost = vfx.preset === 'lightning' ? 8 : vfx.preset === 'plume' ? 6 : 3.2

  return {
    sunDirection,
    keyColor,
    keyIntensity: relight.keyIntensity * (0.25 + day * 1.4 + sunset * 0.5),
    fillSky: mixRgb({ r: 0.08, g: 0.1, b: 0.18 }, { r: 0.55, g: 0.68, b: 0.9 }, day),
    fillGround: mixRgb({ r: 0.04, g: 0.04, b: 0.05 }, { r: 0.22, g: 0.18, b: 0.12 }, day),
    fillIntensity: relight.fillIntensity * (0.2 + day * 0.7 + night * 0.15),
    rimColor: mixRgb({ r: 0.4, g: 0.55, b: 1 }, { r: 1, g: 0.7, b: 0.4 }, sunset),
    rimIntensity: relight.rimIntensity * (0.35 + night * 0.8 + sunset * 0.4),
    vfxColor,
    vfxIntensity: vfxBoost * (0.4 + vfx.emissionRate / 180),
    exposure: clamp(relight.exposure, 0.2, 2.4),
    fogDensity: clamp(relight.fogDensity, 0, 0.08),
    fogColor: mixRgb({ r: 0.03, g: 0.04, b: 0.07 }, { r: 0.55, g: 0.62, b: 0.72 }, day),
  }
}

export function createHeroMaterial(id: MaterialId): Material {
  switch (id) {
    case 'metal':
      return new MeshStandardMaterial({
        color: 0xb7c0c8,
        metalness: 0.92,
        roughness: 0.22,
      })
    case 'basalt':
      return new MeshStandardMaterial({
        color: 0x6a717a,
        metalness: 0.12,
        roughness: 0.42,
      })
    case 'glass':
      return new MeshPhysicalMaterial({
        color: 0xb9d7ea,
        metalness: 0.05,
        roughness: 0.06,
        transmission: 0.72,
        thickness: 0.6,
        transparent: true,
        opacity: 0.55,
        side: DoubleSide,
      })
    case 'concrete':
      return new MeshStandardMaterial({
        color: 0x8b8680,
        metalness: 0.02,
        roughness: 0.86,
      })
    default: {
      const exhaustive: never = id
      throw new Error(`unknown material: ${exhaustive}`)
    }
  }
}

function rock(scale: number, x: number, z: number, material: Material): Mesh {
  const mesh = new Mesh(new IcosahedronGeometry(scale, 1), material)
  mesh.position.set(x, scale * 0.35, z)
  mesh.rotation.set(scale, scale * 0.4, scale * 0.2)
  mesh.castShadow = false
  mesh.receiveShadow = false
  return mesh
}

export type HeroSet = {
  group: Group
  rocks: { x: number; y: number; z: number }[]
  setScene: (sceneId: SceneId, materialId: MaterialId) => void
  dispose: () => void
}

export function createHeroSet(): HeroSet {
  const group = new Group()
  group.name = 'heroes'
  let material = createHeroMaterial('basalt')
  const rocks = [
    { x: 8, y: 2.4, z: 6 },
    { x: -10, y: 2.8, z: 4 },
    { x: 3, y: 2.1, z: -9 },
    { x: -4, y: 3.2, z: -3 },
  ]

  function clear() {
    while (group.children.length > 0) {
      const child = group.children[0]
      group.remove(child)
      child.traverse((node) => {
        const mesh = node as Mesh
        if (mesh.geometry) {
          mesh.geometry.dispose()
        }
      })
    }
  }

  function addPavilion(hero: Material) {
    const floor = new Mesh(new BoxGeometry(7.2, 0.18, 5.4), hero)
    floor.position.set(0, 0.2, 0)
    const left = new Mesh(new BoxGeometry(0.16, 3.2, 5.2), hero)
    left.position.set(-3.4, 1.8, 0)
    const right = left.clone()
    right.position.x = 3.4
    const roof = new Mesh(new BoxGeometry(7.4, 0.12, 5.6), hero)
    roof.position.set(0, 3.45, 0)
    const glass = new Mesh(
      new BoxGeometry(6.6, 2.8, 0.08),
      createHeroMaterial('glass'),
    )
    glass.position.set(0, 1.7, 2.6)
    group.add(floor, left, right, roof, glass)
  }

  function addGantry(hero: Material) {
    const pad = new Mesh(new CylinderGeometry(6.5, 7.2, 0.4, 28), hero)
    pad.position.y = 0.2
    const tower = new Mesh(new BoxGeometry(0.7, 16, 0.7), hero)
    tower.position.set(3.4, 8, 0)
    const arm = new Mesh(new BoxGeometry(4.2, 0.28, 0.28), hero)
    arm.position.set(1.4, 12.5, 0)
    const stack = new Mesh(new CylinderGeometry(0.85, 1.05, 14, 20), createHeroMaterial('metal'))
    stack.position.set(0, 10.4, 0)
    group.add(pad, tower, arm, stack)
  }

  return {
    group,
    rocks,
    setScene(sceneId, materialId) {
      material.dispose()
      material = createHeroMaterial(materialId)
      clear()
      switch (sceneId) {
        case 'ocean':
        case 'storm':
          for (const item of rocks) {
            group.add(rock(item.y, item.x, item.z, material))
          }
          addPavilion(material)
          break
        case 'stage':
          addPavilion(material)
          group.add(rock(1.4, -5.5, 2.2, material))
          group.add(rock(1.1, 5.8, -1.6, material))
          break
        case 'starship':
          addGantry(material)
          break
        default: {
          const exhaustive: never = sceneId
          throw new Error(`unknown scene: ${exhaustive}`)
        }
      }
    },
    dispose() {
      clear()
      material.dispose()
    },
  }
}

export type RelightRig = {
  key: DirectionalLight
  fill: HemisphereLight
  rim: DirectionalLight
  vfxLight: PointLight
  apply: (rig: RelightingRig, renderer: WebGLRenderer, scene: Scene) => void
}

export function createRelightRig(): RelightRig {
  const key = new DirectionalLight(0xfff1d6, 1.4)
  const fill = new HemisphereLight(0x9eb6d8, 0x2a241c, 0.55)
  const rim = new DirectionalLight(0x88aaff, 0.45)
  const vfxLight = new PointLight(0xff7a2a, 2.4, 28, 2)
  vfxLight.position.set(0, 2.2, 0)
  rim.position.set(-8, 6, -10)

  return {
    key,
    fill,
    rim,
    vfxLight,
    apply(rig, renderer, scene) {
      key.color.setRGB(rig.keyColor.r, rig.keyColor.g, rig.keyColor.b)
      key.intensity = rig.keyIntensity
      key.position.set(rig.sunDirection.x * 30, Math.max(rig.sunDirection.y, 0.05) * 30, rig.sunDirection.z * 30)
      fill.color.setRGB(rig.fillSky.r, rig.fillSky.g, rig.fillSky.b)
      fill.groundColor.setRGB(rig.fillGround.r, rig.fillGround.g, rig.fillGround.b)
      fill.intensity = rig.fillIntensity
      rim.color.setRGB(rig.rimColor.r, rig.rimColor.g, rig.rimColor.b)
      rim.intensity = rig.rimIntensity
      vfxLight.color.setRGB(rig.vfxColor.r, rig.vfxColor.g, rig.vfxColor.b)
      vfxLight.intensity = rig.vfxIntensity
      renderer.toneMapping = ACESFilmicToneMapping
      renderer.toneMappingExposure = rig.exposure
      scene.fog = new FogExp2(new Color(rig.fogColor.r, rig.fogColor.g, rig.fogColor.b).getHex(), rig.fogDensity)
    },
  }
}

export function rgbToThree(color: Rgb): Color {
  return new Color(color.r, color.g, color.b)
}
