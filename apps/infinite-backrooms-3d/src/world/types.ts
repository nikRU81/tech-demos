export type PresetId = 'office-1986' | 'abandoned-pool' | 'night-archive'

export type WorldSeed = string

export type ChunkCoord = { cx: number; cz: number }

export type CellKind =
  | 'floor'
  | 'wall'
  | 'column'
  | 'door'
  | 'alcove'
  | 'exit'
  | 'breaker'
  | 'switch'

export type Aabb = {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export type LightSpec = {
  id: string
  x: number
  y: number
  z: number
  warmth: number
}

export type InteractableKind = 'exit' | 'breaker' | 'switch'

export type Interactable = {
  id: string
  kind: InteractableKind
  x: number
  z: number
  yaw: number
}

export type ChunkPlan = {
  coord: ChunkCoord
  sector: number
  cells: CellKind[]
  walls: Aabb[]
  lights: LightSpec[]
  interactables: Interactable[]
}

export type PlayerPose = {
  x: number
  z: number
  yaw: number
  pitch: number
}

export type WorldQuery = {
  seed: WorldSeed
  preset: PresetId
  sector: number
}
