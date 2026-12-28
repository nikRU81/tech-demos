import type { DiffLock, TransferCase, WheelId } from './types.ts'

export interface AxleSpeeds {
  left: number
  right: number
}

export interface AxleGrip {
  left: number
  right: number
}

export function transferRatio(mode: TransferCase): number {
  switch (mode) {
    case '2H':
      return 8.4
    case '4H':
      return 8.4
    case '4L':
      return 22.6
    default: {
      const exhaustive: never = mode
      return exhaustive
    }
  }
}

export function drivenWheels(mode: TransferCase): Record<WheelId, boolean> {
  switch (mode) {
    case '2H':
      return { FL: false, FR: false, RL: true, RR: true }
    case '4H':
    case '4L':
      return { FL: true, FR: true, RL: true, RR: true }
    default: {
      const exhaustive: never = mode
      return exhaustive
    }
  }
}

export function splitAxleTorque(
  axleTorque: number,
  lock: DiffLock,
  speeds: AxleSpeeds,
  grip: AxleGrip,
): { left: number; right: number } {
  switch (lock) {
    case 'open':
      return { left: axleTorque * 0.5, right: axleTorque * 0.5 }
    case 'locked': {
      const leftGrip = Math.max(0.05, grip.left)
      const rightGrip = Math.max(0.05, grip.right)
      const sum = leftGrip + rightGrip
      const bias = 0.18 * Math.sign(speeds.right - speeds.left)
      const leftShare = clampShare(leftGrip / sum + bias)
      return { left: axleTorque * leftShare, right: axleTorque * (1 - leftShare) }
    }
    default: {
      const exhaustive: never = lock
      return exhaustive
    }
  }
}

function clampShare(value: number): number {
  return Math.min(0.88, Math.max(0.12, value))
}

export function splitCenterTorque(
  total: number,
  transfer: TransferCase,
  centerLock: DiffLock,
  frontOmega: number,
  rearOmega: number,
): { front: number; rear: number } {
  switch (transfer) {
    case '2H':
      return { front: 0, rear: total }
    case '4H':
    case '4L':
      switch (centerLock) {
        case 'open':
          return { front: total * 0.5, rear: total * 0.5 }
        case 'locked': {
          const bias = 0.12 * Math.sign(rearOmega - frontOmega)
          const frontShare = Math.min(0.72, Math.max(0.28, 0.5 + bias))
          return { front: total * frontShare, rear: total * (1 - frontShare) }
        }
        default: {
          const exhaustive: never = centerLock
          return exhaustive
        }
      }
    default: {
      const exhaustive: never = transfer
      return exhaustive
    }
  }
}
