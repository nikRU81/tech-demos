export type PresetId = 'tabletop' | 'titles' | 'character'

export type StopMotionFps = 8 | 12 | 24

export type LightName = 'studio' | 'morning' | 'golden' | 'overcast' | 'rainy' | 'night'

export type PartKind =
  | 'sphere'
  | 'ellipsoid'
  | 'capsule'
  | 'box'
  | 'torus'
  | 'cylinder'
  | 'cone'
  | 'drop'

export type TextStyle = 'coil' | 'slab' | 'puffy'

export type Vec3 = {
  x: number
  y: number
  z: number
}

export type ClayPart = {
  id: string
  name: string
  kind: PartKind
  color: number
  position: Vec3
  rotation: Vec3
  scale: Vec3
  squish: number
  size: number
}

export type PartPose = {
  position: Vec3
  rotation: Vec3
  scale: Vec3
  squish: number
}

export type Pose = {
  id: string
  time: number
  label: string
  parts: Record<string, PartPose>
}

export type TitleSettings = {
  text: string
  style: TextStyle
  weight: number
  depth: number
  colors: number[]
}

export type ClayMaterialSettings = {
  prints: number
  detail: number
  shine: number
  boil: number
}

export type TimelineMode = 'idle' | 'playing' | 'scrubbing'

export type StudioDocument = {
  presetId: PresetId
  parts: ClayPart[]
  selectedPartId: string | null
  material: ClayMaterialSettings
  blend: number
  light: LightName
  titles: TitleSettings
  fps: StopMotionFps
  jitter: boolean
  poses: Pose[]
  duration: number
}

export const PART_KINDS: PartKind[] = [
  'sphere',
  'ellipsoid',
  'capsule',
  'box',
  'torus',
  'cylinder',
  'cone',
  'drop',
]

export const LIGHT_NAMES: LightName[] = [
  'studio',
  'morning',
  'golden',
  'overcast',
  'rainy',
  'night',
]

export const FPS_CHOICES: StopMotionFps[] = [8, 12, 24]

export const CLAY_PALETTE: number[] = [
  0xd8453b, 0xf29e4c, 0xf3c871, 0x7fae58, 0x5a9fd6, 0xb07cc6, 0xf4e9d6, 0x3d2b24,
]
