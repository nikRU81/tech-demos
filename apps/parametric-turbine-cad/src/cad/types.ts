export type AlloyId =
  | 'vt6'
  | 'hn77'
  | 'ei868'
  | 'ei437'
  | '12kh18n10t'
  | 'zhS6k'

export type Alloy = {
  id: AlloyId
  name: string
  densityKgM3: number
}

export type TurbineSpec = {
  compressorStages: number
  bladesPerStage: number
  turbineStages: number
  rotorDiameterM: number
  rpm: number
}

export type PartKind =
  | 'intake'
  | 'compressor'
  | 'combustor'
  | 'turbine'
  | 'shaft'
  | 'casing'
  | 'exhaust'

export type PartSpec = {
  id: string
  name: string
  alloy: string
  densityKgM3: number
  solidCount: number
  bladeCount: number
  volumeM3: number
  massKg: number
  kind: PartKind
}

export type MeshData = {
  positions: Float32Array
  indices: Uint32Array
}

export type SolidRole = 'housing' | 'rotor' | 'static'

export type SolidInstance = {
  id: string
  partId: string
  mesh: MeshData
  color: number
  metalness: number
  roughness: number
  emissive: number
  emissiveIntensity: number
  role: SolidRole
  spin: boolean
  stationX: number
  explodeX: number
  explodeY: number
  instances: Float32Array | null
}

export type AssemblyTotals = {
  solidCount: number
  partCount: number
  rotorBladeCount: number
  massKg: number
}

export type AssemblyModel = {
  spec: TurbineSpec
  parts: PartSpec[]
  solids: SolidInstance[]
  totals: AssemblyTotals
  lengthM: number
  radiusM: number
}

export type CutawayPreset = 'full' | 'half' | 'quarter' | 'rotor'

export const ALLOYS: Record<AlloyId, Alloy> = {
  vt6: { id: 'vt6', name: 'ВТ6', densityKgM3: 4430 },
  hn77: { id: 'hn77', name: 'ХН77ТЮР', densityKgM3: 8200 },
  ei868: { id: 'ei868', name: 'ЭИ868', densityKgM3: 8350 },
  ei437: { id: 'ei437', name: 'ЭИ437Б', densityKgM3: 8200 },
  '12kh18n10t': { id: '12kh18n10t', name: '12Х18Н10Т', densityKgM3: 7900 },
  zhS6k: { id: 'zhS6k', name: 'ЖС6К', densityKgM3: 8400 },
}

export const SPEC_LIMITS = {
  compressorStages: { min: 3, max: 8 },
  bladesPerStage: { min: 16, max: 48 },
  turbineStages: { min: 2, max: 4 },
  rotorDiameterM: { min: 0.7, max: 1.4 },
  rpm: { min: 3000, max: 12000 },
} as const

export const DEFAULT_SPEC: TurbineSpec = {
  compressorStages: 6,
  bladesPerStage: 32,
  turbineStages: 3,
  rotorDiameterM: 1.08,
  rpm: 7800,
}
