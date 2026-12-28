import type { PresetId } from './types'

export const PRESET_IDS: readonly PresetId[] = [
  'office-1986',
  'abandoned-pool',
  'night-archive',
]

export function presetTitle(id: PresetId): string {
  switch (id) {
    case 'office-1986':
      return 'Жёлтый офис 1986'
    case 'abandoned-pool':
      return 'Заброшенный бассейн'
    case 'night-archive':
      return 'Ночной архив'
    default: {
      const exhaustive: never = id
      return exhaustive
    }
  }
}

export function isPresetId(value: string): value is PresetId {
  return (PRESET_IDS as readonly string[]).includes(value)
}

export function hallChance(preset: PresetId): number {
  switch (preset) {
    case 'office-1986':
      return 0.34
    case 'abandoned-pool':
      return 0.52
    case 'night-archive':
      return 0.22
    default: {
      const exhaustive: never = preset
      return exhaustive
    }
  }
}
