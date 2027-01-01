export type Vec3 = [number, number, number]
export type Quat = [number, number, number, number]
export type Mat4 = Float32Array

export type SceneId = 'watchmaker' | 'orbital-foundry'

export type ViewMode =
  | 'final'
  | 'wireframe'
  | 'lighting'
  | 'normals'
  | 'depth'
  | 'materials'

export type ViewerQuery = {
  scene: SceneId
  t: number
  mode: ViewMode
}

export type CameraPose = {
  position: Vec3
  target: Vec3
  fovY: number
}

export type EngineUniforms = {
  keyAzimuth: number
  keyElevation: number
  exposure: number
  roughnessScale: number
  animSpeed: number
}

export type FrameStats = {
  fps: number
  frameMs: number
  drawCalls: number
  triangles: number
  passes: string[]
}

export type MaterialKind =
  | 'brass'
  | 'steel'
  | 'brushed'
  | 'ruby'
  | 'plate'
  | 'wood'
  | 'hull'
  | 'tile'
  | 'solar'
  | 'earth'
  | 'truss'

export type MeshData = {
  positions: Float32Array
  normals: Float32Array
  uvs: Float32Array
  barycentrics: Float32Array
  tangents: Float32Array
  indices: Uint32Array
}

export type DrawItem = {
  mesh: MeshData
  model: Mat4
  material: MaterialKind
  albedo: Vec3
  metallic: number
  roughness: number
  anisotropy: number
}

export type SceneFrame = {
  items: DrawItem[]
  camera: CameraPose
  background: 'workshop' | 'orbit'
  keyColor: Vec3
  fillColor: Vec3
  ambientSky: Vec3
  ambientGround: Vec3
}

export type SceneDef = {
  id: SceneId
  title: string
  duration: number
  fps: number
  defaultCamera: CameraPose
  build: (t: number) => SceneFrame
}

export type CompareState = {
  enabled: boolean
  split: number
  debugMode: ViewMode
}

export type MountOptions = {
  scene?: SceneId
  t?: number
  mode?: ViewMode
  playing?: boolean
  uniforms?: Partial<EngineUniforms>
  compare?: Partial<CompareState>
  onStats?: (stats: FrameStats) => void
  onTime?: (t: number) => void
}

export type SceneHandle = {
  setScene: (scene: SceneId) => void
  setTime: (t: number) => void
  setPlaying: (playing: boolean) => void
  setMode: (mode: ViewMode) => void
  setCompare: (compare: CompareState) => void
  setUniforms: (uniforms: Partial<EngineUniforms>) => void
  setFreeCamera: (enabled: boolean) => void
  resetCamera: () => void
  resize: () => void
  getStats: () => FrameStats
  getTime: () => number
  dispose: () => void
}

export const DEFAULT_UNIFORMS: EngineUniforms = {
  keyAzimuth: 0.85,
  keyElevation: 0.72,
  exposure: 1.05,
  roughnessScale: 1,
  animSpeed: 1,
}
