import type { ScenarioParams } from './types'
import { BASELINE_PARAMS } from './types'

export type PresetId = 'baseline' | 'late' | 'purchases' | 'all'

export type ScenarioPreset = {
  id: PresetId
  label: string
  params: ScenarioParams
}

export const PRESETS: ScenarioPreset[] = [
  { id: 'baseline', label: 'Базовый', params: BASELINE_PARAMS },
  {
    id: 'late',
    label: 'Клиенты платят позже',
    params: { delayDays: 28, purchaseDeltaPct: 0, equipmentShiftWeeks: 0 },
  },
  {
    id: 'purchases',
    label: 'Рост закупок',
    params: { delayDays: 0, purchaseDeltaPct: 25, equipmentShiftWeeks: 0 },
  },
  {
    id: 'all',
    label: 'Всё сразу',
    params: { delayDays: 28, purchaseDeltaPct: 25, equipmentShiftWeeks: 3 },
  },
]

export function matchingPresetId(params: ScenarioParams): PresetId | null {
  const found = PRESETS.find(
    (preset) =>
      preset.params.delayDays === params.delayDays &&
      preset.params.purchaseDeltaPct === params.purchaseDeltaPct &&
      preset.params.equipmentShiftWeeks === params.equipmentShiftWeeks,
  )
  return found?.id ?? null
}

export function paramsEqual(a: ScenarioParams, b: ScenarioParams): boolean {
  return (
    a.delayDays === b.delayDays &&
    a.purchaseDeltaPct === b.purchaseDeltaPct &&
    a.equipmentShiftWeeks === b.equipmentShiftWeeks
  )
}
