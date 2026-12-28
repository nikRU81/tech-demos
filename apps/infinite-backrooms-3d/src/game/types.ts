import type { PresetId, WorldSeed } from '../world/types'

export type HudSnapshot = {
  x: number
  z: number
  yaw: number
  pitch: number
  preset: PresetId
  seed: WorldSeed
  sector: number
  chunkX: number
  chunkZ: number
  flashlight: boolean
  fps: number
  renderer: string
  chunkCount: number
  lightsOn: boolean
  distance: number
  menuOpen: boolean
  soundOn: boolean
  stickVisible: boolean
  stickX: number
  stickY: number
  stickOriginX: number
  stickOriginY: number
  nearbyHint: string
}

export type KoridoryApi = {
  getState: () => {
    x: number
    z: number
    yaw: number
    pitch: number
    preset: PresetId
    seed: WorldSeed
    sector: number
    flashlight: boolean
    fps: number
    renderer: string
    chunkCount: number
    lightsOn: boolean
  }
  setPreset: (id: PresetId) => void
  setSeed: (seed: string) => void
  setFlashlight: (on: boolean) => void
  setMove: (forward: number, strafe: number) => void
  look: (dx: number, dy: number) => void
  interact: () => void
  openMenu: () => void
  closeMenu: () => void
  nearestInteractable: () => { kind: string; x: number; z: number } | null
  warpTo: (x: number, z: number, yaw: number) => void
}

declare global {
  interface Window {
    __KORIDORY__?: KoridoryApi
  }
}
