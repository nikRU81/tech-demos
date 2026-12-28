import { clamp } from './math.ts'

export const REST_LENGTH = 0.4
export const MAX_TRAVEL = 0.26
export const BASE_SPRING = 62000
export const BASE_DAMPER = 5200
export const WHEEL_RADIUS = 0.39

export function springRate(stiffness: number): number {
  return BASE_SPRING * clamp(stiffness, 0.55, 1.7)
}

export function damperRate(stiffness: number): number {
  return BASE_DAMPER * clamp(stiffness, 0.55, 1.7)
}

export function clampTravel(compression: number): number {
  return clamp(compression, 0, MAX_TRAVEL)
}

export function equilibriumCompression(massKg: number, stiffness: number, wheels = 4): number {
  const load = (massKg * 9.81) / wheels
  return clampTravel(load / springRate(stiffness))
}

export function springDamperForce(
  compression: number,
  compressionRate: number,
  stiffness: number,
): number {
  const x = clampTravel(compression)
  const bump = compression > MAX_TRAVEL ? (compression - MAX_TRAVEL) * 180000 : 0
  const force = springRate(stiffness) * x + damperRate(stiffness) * compressionRate + bump
  return Math.max(0, force)
}
