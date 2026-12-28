export const STATION_COUNT = 6
export const BUFFER_COUNT = 5
export const SHIFT_HOURS = 8
export const DEFAULT_SEED = 42
export const DEFAULT_TAKT_SEC = 60
export const DEFAULT_BUFFER = 2

export type StationMode =
  | 'IDLE'
  | 'WORKING'
  | 'BLOCKED'
  | 'STARVED'
  | 'FAULT'
  | 'REWORK'

export type PackTone = 'normal' | 'queued' | 'rework' | 'completed'

export type CameraPreset = 'iso' | 'top' | 'bottleneck'

export interface StationSpec {
  id: number
  code: string
  name: string
  robot: string
  payloadKg: number
  nominalCycleSec: number
  variance: number
  reworkProb: number
  microstopProb: number
}

export interface ModeShare {
  work: number
  blocked: number
  starved: number
  fault: number
  rework: number
  idle: number
}

export interface PackView {
  id: number
  tone: PackTone
  along: number
  stationIndex: number | null
  bufferIndex: number | null
}

export interface StationSnapshot {
  spec: StationSpec
  mode: StationMode
  cycleProgress: number
  liveCycleSec: number
  queueLen: number
  downstreamLen: number
  utilization: ModeShare
  cycleScale: number
  forcedFault: boolean
  payloadKg: number
}

export interface ThroughputSample {
  t: number
  pph: number
  wip: number
  bottleneckIndex: number
}

export interface LineSnapshot {
  timeSec: number
  seed: number
  paused: boolean
  speed: number
  targetTaktSec: number
  bufferCapacity: number
  stations: StationSnapshot[]
  buffers: number[]
  packs: PackView[]
  completed: number
  firstPassGood: number
  firstPassTotal: number
  wip: number
  excelPph: number
  actualPph: number
  actualTaktSec: number
  oee: number
  fpy: number
  bottleneckIndex: number
  lostPacksPerShift: number
  throughputSeries: ThroughputSample[]
  excelDeltaPph: number
}

export interface SimOptions {
  seed?: number
  bufferCapacity?: number
  targetTaktSec?: number
  cycleScale?: number[]
  cycleOverrideSec?: Array<number | null>
  forcedFault?: boolean[]
  reworkProb?: number[]
  microstopProb?: number[]
  microstopMinSec?: number
  microstopSpanSec?: number
  varianceScale?: number
  paused?: boolean
  speed?: number
}
