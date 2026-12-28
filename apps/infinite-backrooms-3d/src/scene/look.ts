import type { PresetId } from '../world/types'

export type Atmosphere = {
  fogColor: number
  fogNear: number
  fogFar: number
  ambient: number
  hemiSky: number
  hemiGround: number
  hemiIntensity: number
  fluorescent: number
  fluorescentColor: number
  flashlight: number
  exposure: number
  clear: number
}

export function atmosphereFor(preset: PresetId): Atmosphere {
  switch (preset) {
    case 'office-1986':
      return {
        fogColor: 0xcbb56a,
        fogNear: 7,
        fogFar: 38,
        ambient: 0.28,
        hemiSky: 0xf0e2a8,
        hemiGround: 0x6a5a32,
        hemiIntensity: 0.42,
        fluorescent: 1.55,
        fluorescentColor: 0xfff1c2,
        flashlight: 9.5,
        exposure: 1.05,
        clear: 0xcbb56a,
      }
    case 'abandoned-pool':
      return {
        fogColor: 0x7aa8a4,
        fogNear: 6,
        fogFar: 34,
        ambient: 0.22,
        hemiSky: 0xc5e4df,
        hemiGround: 0x2d4a48,
        hemiIntensity: 0.38,
        fluorescent: 1.15,
        fluorescentColor: 0xd8fff6,
        flashlight: 11,
        exposure: 1.0,
        clear: 0x7aa8a4,
      }
    case 'night-archive':
      return {
        fogColor: 0x1a0c0a,
        fogNear: 4.2,
        fogFar: 22,
        ambient: 0.07,
        hemiSky: 0x6a2418,
        hemiGround: 0x1a0c0a,
        hemiIntensity: 0.2,
        fluorescent: 0.28,
        fluorescentColor: 0xff6a3a,
        flashlight: 34,
        exposure: 1.05,
        clear: 0x120806,
      }
    default: {
      const exhaustive: never = preset
      return exhaustive
    }
  }
}
