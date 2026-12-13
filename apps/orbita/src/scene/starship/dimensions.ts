export const shipHeight = 52.1
export const boosterHeight = 72.3
export const radius = 4.5

// Exterior estimates from V3 photographs. Local Y starts at the bottom of each stage.
export const noseBase = 38.4
export const support = { ship: 39, booster: 63 }
export const hatch = { bottom: 35.3, top: 36.2, center: 35.75, halfAngle: 56 }
export const forward = { hingeLow: 43.3, hingeHigh: 48.6, tipLow: 42.4, tipHigh: 44.4, reach: 3.7 }
export const aft = { hingeLow: 0.5, hingeHigh: 15, tipLow: 0.7, tipHigh: 8.6, reach: 4 }

const curve = ((shipHeight - noseBase) ** 2 + radius ** 2) / (2 * radius)
export function bodyRadius(y: number) {
  const height = Math.max(0, y - noseBase)
  return Math.max(0, Math.sqrt(Math.max(0, curve * curve - height * height)) + radius - curve)
}
