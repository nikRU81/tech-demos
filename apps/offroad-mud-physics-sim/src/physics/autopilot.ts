import { clamp } from './math.ts'
import type { CourseId, DriveInput, Vec3 } from './types.ts'

export interface Waypoint {
  x: number
  z: number
}

export function coursePath(course: CourseId): Waypoint[] {
  switch (course) {
    case 'mudGully':
      return [
        { x: 0, z: -8 },
        { x: -0.4, z: 4 },
        { x: 0.2, z: 16 },
        { x: 0, z: 28 },
        { x: 0.3, z: 38 },
      ]
    case 'rockPass':
      return [
        { x: 0.6, z: -8 },
        { x: -1.2, z: 8 },
        { x: 0.8, z: 22 },
        { x: 0, z: 36 },
      ]
    case 'marshFord':
      return [
        { x: 0.4, z: -8 },
        { x: -0.3, z: 10 },
        { x: 0.2, z: 24 },
        { x: 0, z: 36 },
      ]
    default: {
      const exhaustive: never = course
      return exhaustive
    }
  }
}

export function autopilotInput(
  position: Vec3,
  yaw: number,
  speedMs: number,
  course: CourseId,
  stuckTime: number,
): DriveInput {
  const path = coursePath(course)
  let target = path[path.length - 1]
  for (const point of path) {
    if (point.z > position.z + 2.5) {
      target = point
      break
    }
  }
  const dx = target.x - position.x
  const dz = target.z - position.z
  const desiredYaw = Math.atan2(dx, dz)
  let err = desiredYaw - yaw
  while (err > Math.PI) err -= Math.PI * 2
  while (err < -Math.PI) err += Math.PI * 2
  const steer = clamp(err * 1.35, -1, 1)
  const cruise = course === 'rockPass' ? 4.6 : position.z > 12 ? 2.8 : 5.2
  let throttle = speedMs < cruise ? 0.52 : 0.08
  if (stuckTime > 1.4) throttle = 0.86
  let brake = Math.abs(err) > 0.7 && speedMs > 6 ? 0.25 : 0
  if (position.z > 12 && speedMs > cruise + 0.3) brake = Math.max(brake, 0.55)
  if (position.z > 34) {
    throttle = 0
    brake = 0.7
  }
  return { throttle, brake, steer }
}
