import type { SceneDef, SceneId } from '../types'
import { orbitalScene } from './orbital'
import { watchmakerScene } from './watchmaker'

export const SCENES: Record<SceneId, SceneDef> = {
  watchmaker: watchmakerScene,
  'orbital-foundry': orbitalScene,
}

export function sceneById(id: SceneId): SceneDef {
  return SCENES[id]
}

export function sceneDuration(id: SceneId): number {
  return SCENES[id].duration
}
