export type Vec3 = [number, number, number]

export type Flood = {
  x: number
  y: number
  radius: number
  color: Vec3
}

export type LightState = {
  sun: Vec3
  sunColor: Vec3
  ambient: Vec3
  floods: Flood[]
  flash: number
  flashAt: [number, number]
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / len, v[1] / len, v[2] / len]
}

export function sunFromDay(day: number): { sun: Vec3; sunColor: Vec3; ambient: Vec3; night: number } {
  const t = clamp01(day)
  const angle = (t - 0.25) * Math.PI * 2
  const elevation = Math.sin(angle)
  const sun = normalize([Math.cos(angle), 0.35, Math.max(-0.2, elevation)])
  const night = clamp01(0.22 - elevation)
  const warm = clamp01(1 - Math.abs(elevation) * 1.15)
  const sunColor: Vec3 = [
    0.42 + 0.5 * clamp01(elevation) + 0.38 * warm,
    0.32 + 0.42 * clamp01(elevation) + 0.12 * warm,
    0.22 + 0.48 * clamp01(elevation) - 0.08 * warm,
  ]
  const ambient: Vec3 = [
    0.08 + 0.34 * clamp01(elevation + 0.18),
    0.1 + 0.34 * clamp01(elevation + 0.16),
    0.16 + 0.32 * clamp01(elevation + 0.08),
  ]
  return { sun, sunColor, ambient, night }
}

export function shade(normal: Vec3, light: LightState, point: [number, number]): Vec3 {
  const n = normalize(normal)
  const ndl = Math.max(0, n[0] * light.sun[0] + n[1] * light.sun[1] + n[2] * light.sun[2])
  let r = light.ambient[0] + light.sunColor[0] * ndl
  let g = light.ambient[1] + light.sunColor[1] * ndl
  let b = light.ambient[2] + light.sunColor[2] * ndl
  for (const flood of light.floods) {
    const dx = point[0] - flood.x
    const dy = point[1] - flood.y
    const dist = Math.hypot(dx, dy)
    const fall = Math.max(0, 1 - dist / flood.radius)
    const amount = fall * fall
    r += flood.color[0] * amount
    g += flood.color[1] * amount
    b += flood.color[2] * amount
  }
  if (light.flash > 0) {
    const dist = Math.hypot(point[0] - light.flashAt[0], point[1] - light.flashAt[1])
    const amount = light.flash * Math.max(0, 1 - dist / 280)
    r += 1.4 * amount
    g += 1.1 * amount
    b += 0.6 * amount
  }
  return [r, g, b]
}
