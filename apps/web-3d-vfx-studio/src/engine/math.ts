import type { Rgb, Vec3 } from './types.ts'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function saturate(value: number): number {
  return clamp(value, 0, 1)
}

export function degToRad(degrees: number): number {
  return (degrees * Math.PI) / 180
}

export function length3(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z)
}

export function normalize3(v: Vec3): Vec3 {
  const len = length3(v)
  if (len < 1e-8) {
    return { x: 0, y: 1, z: 0 }
  }
  return { x: v.x / len, y: v.y / len, z: v.z / len }
}

export function hexToRgb(hex: string): Rgb {
  const raw = hex.trim().replace('#', '')
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw
  const n = Number.parseInt(full, 16)
  if (!Number.isFinite(n) || full.length !== 6) {
    return { r: 1, g: 1, b: 1 }
  }
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
  }
}

export function rgbToHex(color: Rgb): string {
  const toByte = (channel: number) =>
    Math.round(saturate(channel) * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${toByte(color.r)}${toByte(color.g)}${toByte(color.b)}`
}

export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = saturate(t)
  return {
    r: lerp(a.r, b.r, k),
    g: lerp(a.g, b.g, k),
    b: lerp(a.b, b.b, k),
  }
}

export function hash11(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5453
  return x - Math.floor(x)
}
