export type Biome = 'dry' | 'clay' | 'mud' | 'rock' | 'ford'
export type TransferCase = '2H' | '4H' | '4L'
export type DiffLock = 'open' | 'locked'
export type WeatherId = 'clear' | 'rain' | 'storm' | 'dusk'
export type CourseId = 'mudGully' | 'rockPass' | 'marshFord'
export type CameraMode = 'chase' | 'wheel' | 'tactical' | 'orbit'
export type WheelId = 'FL' | 'FR' | 'RL' | 'RR'
export type DriveMode = 'manual' | 'autopilot'

export const WHEEL_IDS: readonly WheelId[] = ['FL', 'FR', 'RL', 'RR']

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface Quat {
  x: number
  y: number
  z: number
  w: number
}

export interface DriveInput {
  throttle: number
  brake: number
  steer: number
}

export interface WinchIdle {
  engaged: false
}

export interface WinchPulling {
  engaged: true
  anchorIndex: number
}

export type WinchState = WinchIdle | WinchPulling

export interface Anchor {
  x: number
  z: number
  label: string
}

export interface WheelSnapshot {
  id: WheelId
  biome: Biome
  travelMm: number
  slipPct: number
  mu: number
  sinkageCm: number
  omega: number
  grounded: boolean
  contact: Vec3
}

export interface SimSnapshot {
  time: number
  course: CourseId
  weather: WeatherId
  cameraHint: CameraMode
  driveMode: DriveMode
  transfer: TransferCase
  centerLock: DiffLock
  rearLock: DiffLock
  tirePressureBar: number
  suspensionStiffness: number
  speedKmh: number
  rollDeg: number
  pitchDeg: number
  rutDepthCm: number
  tractionPct: number
  slipPct: number
  wetness: number
  steer: number
  position: Vec3
  rotation: Quat
  wheels: WheelSnapshot[]
  winch: WinchState
  winchAnchor: Vec3 | null
  anchors: Anchor[]
  terrainRevision: number
}

export interface SimConfig {
  course: CourseId
  weather: WeatherId
  transfer: TransferCase
  centerLock: DiffLock
  rearLock: DiffLock
  tirePressureBar: number
  suspensionStiffness: number
  driveMode: DriveMode
}

export const DEFAULT_CONFIG: SimConfig = {
  course: 'mudGully',
  weather: 'clear',
  transfer: '4H',
  centerLock: 'open',
  rearLock: 'open',
  tirePressureBar: 1.8,
  suspensionStiffness: 1,
  driveMode: 'autopilot',
}
