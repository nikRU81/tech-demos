export type PresetId = 'flange' | 'enclosure' | 'bracket' | 'hinge'

export type DisplayMode = 'solid' | 'wire' | 'xray'

export type CameraPreset = 'iso' | 'top' | 'front' | 'fit'

export type ParamMap = Record<string, number>

export interface ParamSpec {
  key: string
  label: string
  min: number
  max: number
  step: number
  unit: string
}

export interface Preset {
  id: PresetId
  title: string
  summary: string
  params: ParamSpec[]
  defaults: ParamMap
  build: (params: ParamMap) => string
}

export type ContractStatus = 'pass' | 'fail' | 'skipped'

export interface ContractCheck {
  source: string
  message: string
  status: ContractStatus
  detail: string
  deltaMm: number | null
}

export interface MeshReport {
  watertight: boolean
  triangles: number
  vertices: number
  sizeMm: [number, number, number]
  parts: number
}

export interface EvalSuccess {
  kind: 'ok'
  glb: Uint8Array
  stl: Uint8Array
  elapsedMs: number
  mesh: MeshReport
  contracts: ContractCheck[]
  observation: string
}

export interface EvalContractBreak {
  kind: 'contract'
  glb: Uint8Array
  stl: Uint8Array
  elapsedMs: number
  mesh: MeshReport
  contracts: ContractCheck[]
  observation: string
  diagnostic: string
}

export interface EvalScriptError {
  kind: 'error'
  diagnostic: string
  elapsedMs: number
}

export type EvalResult = EvalSuccess | EvalContractBreak | EvalScriptError
