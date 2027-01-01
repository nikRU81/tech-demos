import { FreeCamera } from './camera'
import { DeterministicClock } from './clock'
import { createContext } from './gl'
import { EngineRenderer } from './renderer'
import { sceneById } from './scenes/registry'
import {
  DEFAULT_UNIFORMS,
  type CompareState,
  type EngineUniforms,
  type FrameStats,
  type MountOptions,
  type SceneHandle,
  type SceneId,
  type ViewMode,
} from './types'

export function mount(canvas: HTMLCanvasElement, options: MountOptions = {}): SceneHandle {
  const gl = createContext(canvas)
  const renderer = new EngineRenderer(gl)
  let sceneId: SceneId = options.scene ?? 'watchmaker'
  let scene = sceneById(sceneId)
  const clock = new DeterministicClock(scene.duration, scene.fps, options.t ?? 0)
  clock.playing = options.playing ?? true
  let mode: ViewMode = options.mode ?? 'final'
  let uniforms: EngineUniforms = { ...DEFAULT_UNIFORMS, ...options.uniforms }
  clock.speed = uniforms.animSpeed
  let compare: CompareState = {
    enabled: options.compare?.enabled ?? false,
    split: options.compare?.split ?? 0.5,
    debugMode: options.compare?.debugMode ?? 'normals',
  }
  let free = false
  const camera = new FreeCamera(scene.defaultCamera)
  let raf = 0
  let last = performance.now()
  let disposed = false

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr))
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    renderer.resize(w, h)
  }

  const frame = (now: number) => {
    if (disposed) return
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    clock.advance(dt)
    if (free) camera.update(dt)
    resize()
    const built = scene.build(clock.t)
    const pose = free ? camera.camera : built.camera
    if (!free) camera.home = built.camera
    renderer.draw(built, pose, uniforms, mode, compare, clock.t, canvas.width, canvas.height)
    options.onStats?.(renderer.stats)
    options.onTime?.(clock.t)
    raf = requestAnimationFrame(frame)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (!free) return
    camera.keys.add(event.code)
  }
  const onKeyUp = (event: KeyboardEvent) => {
    camera.keys.delete(event.code)
  }
  let dragging = false
  let lastX = 0
  let lastY = 0
  const onPointerDown = (event: PointerEvent) => {
    if (!free) return
    dragging = true
    camera.dragging = true
    lastX = event.clientX
    lastY = event.clientY
    canvas.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: PointerEvent) => {
    if (!free || !dragging) return
    const dx = event.clientX - lastX
    const dy = event.clientY - lastY
    lastX = event.clientX
    lastY = event.clientY
    if (event.shiftKey) camera.pan(dx, dy, canvas.clientHeight)
    else camera.orbit(dx, dy)
  }
  const onPointerUp = () => {
    dragging = false
    camera.dragging = false
  }
  const onWheel = (event: WheelEvent) => {
    if (!free) return
    event.preventDefault()
    camera.dolly(event.deltaY * 0.0015)
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('wheel', onWheel, { passive: false })

  resize()
  raf = requestAnimationFrame(frame)

  return {
    setScene(next) {
      sceneId = next
      scene = sceneById(sceneId)
      clock.setDuration(scene.duration)
      clock.seek(0)
      camera.home = scene.defaultCamera
      camera.reset()
    },
    setTime(t) {
      clock.seek(t)
    },
    setPlaying(playing) {
      clock.playing = playing
    },
    setMode(next) {
      mode = next
    },
    setCompare(next) {
      compare = next
    },
    setUniforms(next) {
      uniforms = { ...uniforms, ...next }
      clock.speed = uniforms.animSpeed
    },
    setFreeCamera(enabled) {
      free = enabled
      if (enabled) camera.setFrom(scene.build(clock.t).camera)
    },
    resetCamera() {
      camera.reset()
    },
    resize,
    getStats() {
      return renderer.stats
    },
    getTime() {
      return clock.t
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('wheel', onWheel)
      renderer.dispose()
    },
  }
}

export type { FrameStats, MountOptions, SceneHandle }
