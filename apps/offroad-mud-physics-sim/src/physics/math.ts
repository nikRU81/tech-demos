import type { Quat, Vec3 } from './types.ts'

export function vec3(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z }
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }
}

export function scale(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s }
}

export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  }
}

export function length(a: Vec3): number {
  return Math.hypot(a.x, a.y, a.z)
}

export function normalize(a: Vec3): Vec3 {
  const len = length(a)
  if (len < 1e-9) return { x: 0, y: 1, z: 0 }
  return scale(a, 1 / len)
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function quatIdentity(): Quat {
  return { x: 0, y: 0, z: 0, w: 1 }
}

export function quatNormalize(q: Quat): Quat {
  const len = Math.hypot(q.x, q.y, q.z, q.w)
  if (len < 1e-9) return quatIdentity()
  return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len }
}

export function quatMul(a: Quat, b: Quat): Quat {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  }
}

export function quatFromAxisAngle(axis: Vec3, angle: number): Quat {
  const half = angle * 0.5
  const s = Math.sin(half)
  const n = normalize(axis)
  return { x: n.x * s, y: n.y * s, z: n.z * s, w: Math.cos(half) }
}

export function rotateVec(q: Quat, v: Vec3): Vec3 {
  const qv = { x: q.x, y: q.y, z: q.z }
  const t = scale(cross(qv, v), 2)
  return add(v, add(scale(t, q.w), cross(qv, t)))
}

export function integrateQuat(q: Quat, omega: Vec3, dt: number): Quat {
  const spin = { x: omega.x * dt, y: omega.y * dt, z: omega.z * dt, w: 0 }
  const dq = quatMul(spin, q)
  return quatNormalize({
    x: q.x + dq.x * 0.5,
    y: q.y + dq.y * 0.5,
    z: q.z + dq.z * 0.5,
    w: q.w + dq.w * 0.5,
  })
}

export function quatToEuler(q: Quat): { roll: number; pitch: number; yaw: number } {
  const forward = rotateVec(q, { x: 0, y: 0, z: 1 })
  const right = rotateVec(q, { x: 1, y: 0, z: 0 })
  const up = rotateVec(q, { x: 0, y: 1, z: 0 })
  const pitch = Math.asin(clamp(forward.y, -1, 1))
  const roll = Math.atan2(right.y, up.y)
  const yaw = Math.atan2(forward.x, forward.z)
  return { roll, pitch, yaw }
}

export function yawQuat(yaw: number): Quat {
  return quatFromAxisAngle({ x: 0, y: 1, z: 0 }, yaw)
}
