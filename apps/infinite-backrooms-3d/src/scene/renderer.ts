import {
  AmbientLight,
  Color,
  Fog,
  HemisphereLight,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  SpotLight,
  SRGBColorSpace,
  WebGLRenderer,
  ACESFilmicToneMapping,
  NoToneMapping,
} from 'three'
import { EYE_HEIGHT } from '../world/constants'
import type { ChunkPlan, PlayerPose, PresetId } from '../world/types'
import { buildChunkView, disposeChunkView, type ChunkView } from './chunkMesh'
import { fluorescentFlicker } from './flicker'
import { atmosphereFor } from './look'
import { buildMaterials, disposeMaterials, type SceneMaterials } from './materials'
import { buildTextures, disposeTextures, type TexturePack } from './textures'

const MAX_POINT_LIGHTS = 10
const SOFTWARE_POINT_LIGHTS = 6

function rendererName(renderer: WebGLRenderer): string {
  const gl = renderer.getContext()
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  if (!debug) {
    return ''
  }
  return String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) ?? '')
}

function isSoftwareRenderer(name: string): boolean {
  return /swiftshader|llvmpipe|softpipe|software/i.test(name)
}

export class SceneRenderer {
  readonly renderer: WebGLRenderer
  readonly camera: PerspectiveCamera
  readonly rendererLabel: string
  private scene = new Scene()
  private ambient: AmbientLight
  private hemi: HemisphereLight
  private flashlight: SpotLight
  private pointLights: PointLight[] = []
  private views = new Map<string, ChunkView>()
  private textures: TexturePack
  private materials: SceneMaterials
  private preset: PresetId
  private canvas: HTMLCanvasElement
  private software: boolean
  private lightBudget: number

  constructor(canvas: HTMLCanvasElement, preset: PresetId) {
    this.canvas = canvas
    this.preset = preset
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    })
    const gpuName = rendererName(this.renderer)
    this.software = isSoftwareRenderer(gpuName)
    this.lightBudget = this.software ? SOFTWARE_POINT_LIGHTS : MAX_POINT_LIGHTS
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = this.software ? NoToneMapping : ACESFilmicToneMapping
    this.renderer.setPixelRatio(
      this.software ? 1 : Math.min(window.devicePixelRatio, 1.75),
    )
    this.rendererLabel = this.renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL'
    this.camera = new PerspectiveCamera(72, 1, 0.08, 80)
    this.camera.rotation.order = 'YXZ'
    this.textures = buildTextures(preset)
    this.materials = buildMaterials(this.textures, preset === 'night-archive')
    const look = atmosphereFor(preset)
    this.ambient = new AmbientLight(0xffffff, look.ambient)
    this.hemi = new HemisphereLight(look.hemiSky, look.hemiGround, look.hemiIntensity)
    this.flashlight = new SpotLight(0xfff4d8, 0, 20, Math.PI / 7.4, 0.42, 1.85)
    this.flashlight.position.set(0.08, -0.06, 0.05)
    this.camera.add(this.flashlight)
    this.camera.add(this.flashlight.target)
    this.flashlight.target.position.set(0, 0, -1)
    this.scene.add(this.ambient)
    this.scene.add(this.hemi)
    this.scene.add(this.camera)
    for (let i = 0; i < this.lightBudget; i += 1) {
      const light = new PointLight(look.fluorescentColor, 0, 11, 1.6)
      this.pointLights.push(light)
      this.scene.add(light)
    }
    this.applyAtmosphere(preset)
    this.resize()
  }

  applyAtmosphere(preset: PresetId): void {
    const look = atmosphereFor(preset)
    this.scene.fog = new Fog(look.fogColor, look.fogNear, look.fogFar)
    this.scene.background = new Color(look.clear)
    this.ambient.intensity = look.ambient
    this.hemi.color.setHex(look.hemiSky)
    this.hemi.groundColor.setHex(look.hemiGround)
    this.hemi.intensity = look.hemiIntensity
    this.renderer.toneMappingExposure = look.exposure
    for (const light of this.pointLights) {
      light.color.setHex(look.fluorescentColor)
    }
    this.materials.panel.emissive.setHex(look.fluorescentColor)
    this.materials.panel.color.setHex(look.fluorescentColor)
  }

  rebuildPreset(preset: PresetId): void {
    this.clearChunks()
    disposeMaterials(this.materials)
    disposeTextures(this.textures)
    this.preset = preset
    this.textures = buildTextures(preset)
    this.materials = buildMaterials(this.textures, preset === 'night-archive')
    this.applyAtmosphere(preset)
  }

  syncChunks(plans: Map<string, ChunkPlan>): void {
    for (const [key, view] of this.views) {
      const plan = plans.get(key)
      if (!plan || view.plan !== plan) {
        disposeChunkView(view)
        this.views.delete(key)
      }
    }
    for (const [key, plan] of plans) {
      if (!this.views.has(key)) {
        const view = buildChunkView(plan, this.materials)
        this.scene.add(view.group)
        this.views.set(key, view)
      }
    }
  }

  update(
    pose: PlayerPose,
    bob: number,
    timeSec: number,
    lightsOn: boolean,
    flashlightOn: boolean,
    plans: Map<string, ChunkPlan>,
  ): void {
    this.camera.position.set(pose.x, EYE_HEIGHT + bob, pose.z)
    this.camera.rotation.y = pose.yaw
    this.camera.rotation.x = pose.pitch
    const look = atmosphereFor(this.preset)
    this.flashlight.intensity = flashlightOn ? look.flashlight : 0

    const ranked: Array<{ x: number; y: number; z: number; id: string; dist: number }> = []
    for (const plan of plans.values()) {
      for (const spec of plan.lights) {
        const dx = spec.x - pose.x
        const dz = spec.z - pose.z
        ranked.push({
          x: spec.x,
          y: spec.y,
          z: spec.z,
          id: spec.id,
          dist: dx * dx + dz * dz,
        })
      }
    }
    ranked.sort((a, b) => a.dist - b.dist)

    for (let i = 0; i < this.pointLights.length; i += 1) {
      const light = this.pointLights[i]
      const spec = ranked[i]
      if (!light) {
        continue
      }
      if (!spec) {
        light.intensity = 0
        continue
      }
      const flicker = fluorescentFlicker(spec.id, timeSec, lightsOn)
      light.position.set(spec.x, spec.y - 0.1, spec.z)
      light.intensity = look.fluorescent * flicker
    }

    for (const view of this.views.values()) {
      for (const panel of view.panels) {
        const id = String(panel.userData.lightId ?? '')
        const flicker = fluorescentFlicker(id, timeSec, lightsOn)
        const material = panel.material
        if (material instanceof MeshStandardMaterial) {
          material.emissiveIntensity = look.fluorescent * flicker * 1.15
        }
      }
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera)
  }

  resize(): void {
    const width = this.canvas.clientWidth || window.innerWidth
    const height = this.canvas.clientHeight || window.innerHeight
    this.camera.aspect = width / Math.max(1, height)
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
  }

  chunkCount(): number {
    return this.views.size
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null)
    this.clearChunks()
    disposeMaterials(this.materials)
    disposeTextures(this.textures)
    this.renderer.dispose()
  }

  private clearChunks(): void {
    for (const view of this.views.values()) {
      disposeChunkView(view)
    }
    this.views.clear()
  }
}
