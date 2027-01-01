import type { ViewMode } from './types'

export type ViewModeInfo = {
  id: ViewMode
  label: string
  gl: number
}

export const VIEW_MODES: ViewModeInfo[] = [
  { id: 'final', label: 'Финал', gl: 0 },
  { id: 'wireframe', label: 'Сетка', gl: 1 },
  { id: 'lighting', label: 'Только свет', gl: 2 },
  { id: 'normals', label: 'Нормали', gl: 3 },
  { id: 'depth', label: 'Глубина', gl: 4 },
  { id: 'materials', label: 'Материалы', gl: 5 },
]

const MODE_IDS = new Set<string>(VIEW_MODES.map((mode) => mode.id))

export function isViewMode(value: string): value is ViewMode {
  return MODE_IDS.has(value)
}

export function viewModeInfo(id: ViewMode): ViewModeInfo {
  const found = VIEW_MODES.find((mode) => mode.id === id)
  if (!found) return VIEW_MODES[0]
  return found
}

export function cycleViewMode(id: ViewMode, dir: 1 | -1): ViewMode {
  const index = VIEW_MODES.findIndex((mode) => mode.id === id)
  const next = (index + dir + VIEW_MODES.length) % VIEW_MODES.length
  return VIEW_MODES[next].id
}

export function debugModes(): ViewMode[] {
  return VIEW_MODES.filter((mode) => mode.id !== 'final').map((mode) => mode.id)
}
