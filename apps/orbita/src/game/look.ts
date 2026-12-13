// Soft centre for the forward instruments, faster travel at the window edges.
export function mouseView(x: number, y: number, crew: boolean) {
  const d = x * 2 - 1
  const side = Math.abs(d)
  const upper = crew ? 0.241 : 0.343
  const tiltUp = Math.max(0, (upper - y) / upper)
  const tiltDown = Math.max(0, (y - 0.74) / 0.26)
  const lowerEdge = Math.max(0, (y - 0.915) / 0.085)
  const sideWeight = Math.min(1, Math.max(0, (side - 0.67) / 0.17))
  const consoleZone = y > (crew ? 0.249 : 0.521) && y < 0.93
  const grip = consoleZone ? sideWeight : 1
  const yaw = -Math.sign(d) * (0.5 * side + 2.56 * side ** 4.35) * grip
  const worldPitch = tiltUp ** 1.55 * 1.29 - Math.max(tiltDown * sideWeight, lowerEdge) * 1.24
  const smallTilt = -0.37 * Math.max(0, y - upper) * grip * side
  return { x: yaw, y: Math.max(-1.35, Math.min(1.31, worldPitch + smallTilt)) }
}

// Keep continuous motion across the aft hatch, where yaw wraps from π to −π.
export function wrapYaw(value: number) {
  return Math.atan2(Math.sin(value), Math.cos(value))
}

export function relativeView(
  view: { x: number; y: number; zoom: number },
  dx: number,
  dy: number,
  sensitivity = 100,
) {
  const scale = (0.0033 * (sensitivity / 100)) / view.zoom
  return {
    x: wrapYaw(view.x - dx * scale),
    y: Math.max(-1.35, Math.min(1.31, view.y - dy * scale)),
  }
}

// A browser may decline pointer lock. Let the player turn continuously
// with the ordinary pointer, leaving the central area free for the controls.
export function edgeSpeed(fraction: number) {
  const centre = fraction * 2 - 1
  const t = Math.max(0, Math.min(1, (Math.abs(centre) - 0.79) / 0.21))
  return Math.sign(centre) * t * t
}

export function lookState(look: { x: number; y: number; zoom: number }) {
  const turn = Math.abs(look.x) + Math.abs(look.y)
  return turn > 0.75 ? 2 : turn + Math.abs(look.zoom - 1) > 0.02 ? 1 : 0
}
