import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import {
  applyDocumentPose,
  applyLight,
  cameraLookTarget,
  createClayWorld,
  disposeClayWorld,
  pickPartId,
  rebuildClayRoot,
  renderClayWorld,
  resizeClayWorld,
  snapshotPng,
  type ClayWorld,
} from './clayScene.ts'
import { exportClayGlb, glbFileName, snapshotFileName } from './glbExport.ts'
import {
  createClock,
  pauseClock,
  playClock,
  posedParts,
  scrubClock,
  setClockFps,
  tickClock,
  type TimelineClock,
} from './stopMotionTimeline.ts'
import type { StudioDocument } from './types.ts'

export type ClayRuntime = {
  setDocument: (document: StudioDocument) => void
  resize: (width: number, height: number) => void
  render: (timeMs: number) => void
  play: () => void
  pause: () => void
  scrub: (time: number) => void
  pick: (ndcX: number, ndcY: number) => string | null
  snapshotPng: () => string
  exportGlb: () => Promise<ArrayBuffer>
  snapshotName: () => string
  glbName: () => string
  clock: () => TimelineClock
  dispose: () => void
}

function structureKey(document: StudioDocument): string {
  return JSON.stringify({
    presetId: document.presetId,
    blend: document.blend,
    material: document.material,
    titles: document.titles,
    parts: document.parts.map((part) => ({
      id: part.id,
      kind: part.kind,
      color: part.color,
      size: part.size,
    })),
  })
}

export function createClayRuntime(canvas: HTMLCanvasElement): ClayRuntime {
  const world: ClayWorld = createClayWorld(canvas, canvas.clientWidth || 960, canvas.clientHeight || 540)
  const controls = new OrbitControls(world.camera, canvas)
  controls.enableDamping = true
  controls.target.copy(cameraLookTarget())
  controls.maxPolarAngle = Math.PI * 0.49
  controls.minDistance = 2.2
  controls.maxDistance = 9

  let document: StudioDocument | null = null
  let key = ''
  let clock = createClock(12, 2.4)
  let lastMs = 0

  const poseNow = (time: number) => {
    if (!document) {
      return
    }
    const posed = posedParts(
      document.parts,
      document.poses,
      time,
      document.fps,
      document.duration,
      document.jitter,
    )
    applyDocumentPose(world, posed, clock.frame)
  }

  return {
    setDocument(next) {
      const nextKey = structureKey(next)
      document = next
      clock = {
        ...clock,
        fps: next.fps,
        duration: next.duration,
      }
      clock = setClockFps(clock, next.fps)
      if (nextKey !== key) {
        key = nextKey
        rebuildClayRoot(world, next)
        applyLight(world, next.light)
      } else {
        applyLight(world, next.light)
      }
      poseNow(clock.time)
    },
    resize(width, height) {
      resizeClayWorld(world, width, height, document?.presetId ?? 'tabletop')
    },
    render(timeMs) {
      const dt = lastMs === 0 ? 0 : Math.max(0, (timeMs - lastMs) / 1000)
      lastMs = timeMs
      clock = tickClock(clock, dt)
      poseNow(clock.time)
      controls.update()
      renderClayWorld(world, clock.frame)
    },
    play() {
      clock = playClock(clock)
    },
    pause() {
      clock = pauseClock(clock)
    },
    scrub(time) {
      clock = scrubClock(clock, time)
      poseNow(clock.time)
    },
    pick(ndcX, ndcY) {
      return pickPartId(world, ndcX, ndcY)
    },
    snapshotPng() {
      return snapshotPng(world)
    },
    async exportGlb() {
      if (!document) {
        throw new Error('Сцена ещё не собрана')
      }
      return exportClayGlb({
        scene: world.scene,
        camera: world.camera,
        pose: (time) => {
          clock = scrubClock(clock, time)
          poseNow(time)
        },
        seconds: document.duration,
        fps: document.fps,
        at: clock.time,
        name: document.presetId,
      })
    },
    snapshotName() {
      return snapshotFileName(document?.presetId ?? 'tabletop')
    },
    glbName() {
      return glbFileName(document?.presetId ?? 'tabletop')
    },
    clock() {
      return clock
    },
    dispose() {
      controls.dispose()
      disposeClayWorld(world)
    },
  }
}
