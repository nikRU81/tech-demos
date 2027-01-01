import { add, clamp, cross, len, mul, norm, sub } from './math'
import type { CameraPose, Vec3 } from './types'

const UP: Vec3 = [0, 1, 0]

export class FreeCamera {
  target: Vec3 = [0, 0, 0]
  yaw = 0
  pitch = 0.3
  dist = 10
  fovY = (50 * Math.PI) / 180
  vel = { yaw: 0, pitch: 0 }
  keys = new Set<string>()
  baseDist = 10
  dragging = false
  home: CameraPose

  constructor(home: CameraPose) {
    this.home = home
    this.setFrom(home)
  }

  setFrom(cam: CameraPose): void {
    const off = sub(cam.position, cam.target)
    this.dist = Math.max(1e-3, len(off))
    this.baseDist = this.dist
    this.pitch = Math.asin(clamp(off[1] / this.dist, -1, 1))
    this.yaw = Math.atan2(off[0], off[2])
    this.target = [...cam.target]
    this.fovY = cam.fovY
    this.vel = { yaw: 0, pitch: 0 }
  }

  reset(): void {
    this.setFrom(this.home)
  }

  get camera(): CameraPose {
    const cp = Math.cos(this.pitch)
    const off: Vec3 = [
      Math.sin(this.yaw) * cp * this.dist,
      Math.sin(this.pitch) * this.dist,
      Math.cos(this.yaw) * cp * this.dist,
    ]
    return {
      position: add(this.target, off),
      target: [...this.target],
      fovY: this.fovY,
    }
  }

  get basis(): { f: Vec3; r: Vec3; u: Vec3 } {
    const cam = this.camera
    const f = norm(sub(cam.target, cam.position))
    const r = norm(cross(f, UP))
    const u = cross(r, f)
    return { f, r, u }
  }

  get orbitRate(): number {
    return 0.005 * clamp(this.fovY / 0.8, 0.12, 1.2)
  }

  orbit(dx: number, dy: number): void {
    this.yaw -= dx * this.orbitRate
    this.pitch = clamp(this.pitch + dy * this.orbitRate, -1.52, 1.52)
  }

  pan(dx: number, dy: number, viewH: number): void {
    const { r, u } = this.basis
    const k = (2 * this.dist * Math.tan(this.fovY / 2)) / Math.max(1, viewH)
    this.target = add(this.target, add(mul(r, -dx * k), mul(u, dy * k)))
  }

  dolly(amount: number): void {
    this.dist = clamp(this.dist * Math.exp(amount), this.baseDist * 0.02, this.baseDist * 40)
  }

  update(dt: number): boolean {
    let moving = false
    const decay = Math.exp(-dt * 5)
    if (!this.dragging) {
      if (Math.abs(this.vel.yaw) + Math.abs(this.vel.pitch) > 1e-4) {
        this.yaw += this.vel.yaw * dt
        this.pitch = clamp(this.pitch + this.vel.pitch * dt, -1.52, 1.52)
        this.vel.yaw *= decay
        this.vel.pitch *= decay
        moving = true
      }
    }
    const k = this.keys
    if (k.size) {
      const { f, r } = this.basis
      const fl = norm([f[0], 0, f[2]])
      let mv: Vec3 = [0, 0, 0]
      const fast = k.has('ShiftLeft') || k.has('ShiftRight')
      if (k.has('KeyW')) mv = add(mv, fast ? f : fl)
      if (k.has('KeyS')) mv = add(mv, mul(fast ? f : fl, -1))
      if (k.has('KeyD')) mv = add(mv, r)
      if (k.has('KeyA')) mv = add(mv, mul(r, -1))
      if (k.has('KeyE')) mv = add(mv, UP)
      if (k.has('KeyQ')) mv = add(mv, mul(UP, -1))
      if (len(mv) > 0) {
        const speed = this.baseDist * (fast ? 1.6 : 0.6)
        this.target = add(this.target, mul(norm(mv), speed * dt))
        moving = true
      }
    }
    return moving
  }
}
