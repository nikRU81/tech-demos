import type { Camera, Scene } from 'three'
import { toGLB } from 'claymation/export'
import type { PresetId, StopMotionFps } from './types.ts'

export function snapshotFileName(presetId: PresetId): string {
  return `clay-studio-${presetId}.png`
}

export function glbFileName(presetId: PresetId): string {
  return `clay-studio-${presetId}.glb`
}

export async function exportClayGlb(options: {
  scene: Scene
  camera: Camera
  pose: (time: number) => void
  seconds: number
  fps: StopMotionFps
  at: number
  name: string
}): Promise<ArrayBuffer> {
  const stage = {
    pose: options.pose,
    camera: options.camera,
    meta: {
      seconds: options.seconds,
      fps: options.fps,
      loop: true,
      still: options.at,
    },
  }
  return toGLB(options.scene, {
    stage: stage as never,
    animate: true,
    set: true,
    camera: options.camera,
    name: options.name,
  })
}
