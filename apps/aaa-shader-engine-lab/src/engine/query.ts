import { wrapTime } from './clock'
import type { SceneId, ViewerQuery, ViewMode } from './types'
import { isViewMode } from './view-modes'

export const SCENE_IDS: SceneId[] = ['watchmaker', 'orbital-foundry']

export function isSceneId(value: string): value is SceneId {
  return value === 'watchmaker' || value === 'orbital-foundry'
}

export function parseViewerQuery(
  search: string,
  durationFor: (scene: SceneId) => number,
): ViewerQuery {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const sceneRaw = params.get('scene') ?? 'watchmaker'
  const scene: SceneId = isSceneId(sceneRaw) ? sceneRaw : 'watchmaker'
  const modeRaw = params.get('mode') ?? 'final'
  const mode: ViewMode = isViewMode(modeRaw) ? modeRaw : 'final'
  const tRaw = Number(params.get('t') ?? '0')
  const t = Number.isFinite(tRaw) ? wrapTime(tRaw, durationFor(scene)) : 0
  return { scene, t, mode }
}

export function serializeViewerQuery(query: ViewerQuery): string {
  const params = new URLSearchParams()
  params.set('scene', query.scene)
  params.set('t', query.t.toFixed(3))
  params.set('mode', query.mode)
  return `?${params.toString()}`
}

export function cycleScene(id: SceneId, dir: 1 | -1): SceneId {
  const index = SCENE_IDS.indexOf(id)
  return SCENE_IDS[(index + dir + SCENE_IDS.length) % SCENE_IDS.length]
}
