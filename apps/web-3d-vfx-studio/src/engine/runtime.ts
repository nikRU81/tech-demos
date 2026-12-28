import {
  Color,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { computeAtmospherePalette, computeSunDirection, createCloudSky } from './clouds.ts'
import { createHeroSet, createRelightRig, computeRelightingRig, rgbToThree } from './relight.ts'
import { SCENE_PRESETS } from './presets.ts'
import type { StudioDocument } from './types.ts'
import { createVfxSystem } from './vfx.ts'
import { createWaterSurface } from './water.ts'

export type StudioTelemetry = {
  fps: number
  particles: number
  drawCalls: number
  shaderMode: string
}

export type StudioRuntime = {
  setDocument: (document: StudioDocument) => void
  resize: (width: number, height: number) => void
  render: (timeMs: number) => StudioTelemetry
  snapshotPng: () => string
  dispose: () => void
}

export function createStudioRuntime(canvas: HTMLCanvasElement): StudioRuntime {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))

  const scene = new Scene()
  const camera = new PerspectiveCamera(55, 1, 0.1, 900)
  camera.position.set(16, 7.5, 18)

  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.target.set(0, 1.6, 0)
  controls.maxPolarAngle = Math.PI * 0.49
  controls.minDistance = 6
  controls.maxDistance = 70

  const sky = createCloudSky()
  const water = createWaterSurface()
  const vfx = createVfxSystem()
  const heroes = createHeroSet()
  const lights = createRelightRig()
  const groundMaterial = new MeshStandardMaterial({
    color: 0x3a3d42,
    roughness: 0.82,
    metalness: 0.08,
  })
  const ground = new Mesh(new PlaneGeometry(80, 80), groundMaterial)
  ground.rotation.x = -Math.PI / 2
  ground.position.y = 0.01
  ground.name = 'stage-ground'

  scene.add(sky.mesh, water.mesh, vfx.points, vfx.lightning, vfx.plumeCore, heroes.group, ground)
  scene.add(lights.key, lights.fill, lights.rim, lights.vfxLight)

  let document: StudioDocument | null = null
  let lastTime = 0
  let fps = 60
  let lastScene = ''
  let lastMaterial = ''

  function applyDocument(next: StudioDocument) {
    document = next
    const preset = SCENE_PRESETS[next.sceneId]
    if (lastScene !== next.sceneId || lastMaterial !== next.relight.material) {
      heroes.setScene(next.sceneId, next.relight.material)
      if (lastScene !== next.sceneId) {
        if (next.sceneId === 'starship') {
          camera.position.set(16, 6.5, 18)
          controls.target.set(0, 6.5, 0)
        } else if (next.sceneId === 'stage') {
          camera.position.set(11, 5.2, 13)
          controls.target.set(0, 1.8, 0)
        } else {
          camera.position.set(16, 7.5, 18)
          controls.target.set(0, 1.6, 0)
        }
      }
      lastScene = next.sceneId
      lastMaterial = next.relight.material
    }
    const waterVisible = next.sceneId === 'ocean' || next.sceneId === 'storm'
    water.mesh.visible = waterVisible
    ground.visible = !waterVisible
    vfx.setUniforms(next.vfx, preset.weather, next.sceneId)
    lights.vfxLight.position.set(0, next.vfx.preset === 'plume' ? 4.5 : 2.4, 0)
  }

  return {
    setDocument(next) {
      applyDocument(next)
    },
    resize(width, height) {
      const w = Math.max(1, width)
      const h = Math.max(1, height)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    },
    render(timeMs) {
      const time = timeMs / 1000
      const dt = lastTime === 0 ? 1 / 60 : Math.min(0.05, time - lastTime)
      lastTime = time
      fps = fps * 0.9 + (1 / Math.max(dt, 1 / 120)) * 0.1
      controls.update()

      if (document) {
        const palette = computeAtmospherePalette(document.clouds.sunElevation)
        const sun = computeSunDirection(document.clouds.sunElevation, document.clouds.sunAzimuth)
        sky.setUniforms(document.clouds, time, camera)
        water.setUniforms(
          document.water,
          time,
          camera,
          sun,
          rgbToThree(palette.sun),
          rgbToThree(palette.horizon),
          rgbToThree(palette.zenith),
          heroes.rocks,
        )
        const rig = computeRelightingRig(
          document.clouds.sunElevation,
          document.clouds.sunAzimuth,
          document.relight,
          document.vfx,
        )
        lights.apply(rig, renderer, scene)
        vfx.step(dt, time)
        renderer.setClearColor(new Color(palette.horizon.r, palette.horizon.g, palette.horizon.b), 1)
      }

      renderer.render(scene, camera)
      return {
        fps,
        particles: vfx.particleCount(),
        drawCalls: renderer.info.render.calls,
        shaderMode: 'WebGL2 GLSL',
      }
    },
    snapshotPng() {
      renderer.render(scene, camera)
      return canvas.toDataURL('image/png')
    },
    dispose() {
      controls.dispose()
      sky.dispose()
      water.dispose()
      vfx.dispose()
      heroes.dispose()
      ground.geometry.dispose()
      groundMaterial.dispose()
      renderer.dispose()
    },
  }
}
