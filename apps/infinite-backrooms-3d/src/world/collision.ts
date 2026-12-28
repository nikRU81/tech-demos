import { PLAYER_RADIUS } from './constants'
import type { Aabb } from './types'

export function circleOverlapsAabb(
  x: number,
  z: number,
  radius: number,
  box: Aabb,
): boolean {
  const closestX = Math.min(box.maxX, Math.max(box.minX, x))
  const closestZ = Math.min(box.maxZ, Math.max(box.minZ, z))
  const dx = x - closestX
  const dz = z - closestZ
  return dx * dx + dz * dz < radius * radius - 1e-10
}

export function overlapsAny(
  x: number,
  z: number,
  walls: readonly Aabb[],
  radius = PLAYER_RADIUS,
): boolean {
  return walls.some((box) => circleOverlapsAabb(x, z, radius, box))
}

function resolveAgainstBox(
  x: number,
  z: number,
  radius: number,
  box: Aabb,
): { x: number; z: number } {
  const insideX = x >= box.minX && x <= box.maxX
  const insideZ = z >= box.minZ && z <= box.maxZ

  if (insideX && insideZ) {
    const left = x - box.minX
    const right = box.maxX - x
    const near = z - box.minZ
    const far = box.maxZ - z
    const minPen = Math.min(left, right, near, far)
    if (minPen === left) {
      return { x: box.minX - radius, z }
    }
    if (minPen === right) {
      return { x: box.maxX + radius, z }
    }
    if (minPen === near) {
      return { x, z: box.minZ - radius }
    }
    return { x, z: box.maxZ + radius }
  }

  const closestX = Math.min(box.maxX, Math.max(box.minX, x))
  const closestZ = Math.min(box.maxZ, Math.max(box.minZ, z))
  let dx = x - closestX
  let dz = z - closestZ
  const distSq = dx * dx + dz * dz
  if (distSq >= radius * radius || distSq === 0) {
    if (distSq === 0) {
      return { x: box.minX - radius, z }
    }
    return { x, z }
  }
  const dist = Math.sqrt(distSq)
  const push = (radius - dist) / dist
  dx *= push
  dz *= push
  return { x: x + dx, z: z + dz }
}

export function resolveCollision(
  x: number,
  z: number,
  walls: readonly Aabb[],
  radius = PLAYER_RADIUS,
): { x: number; z: number } {
  let px = x
  let pz = z
  for (let iter = 0; iter < 8; iter += 1) {
    let moved = false
    for (const box of walls) {
      if (!circleOverlapsAabb(px, pz, radius, box)) {
        continue
      }
      const next = resolveAgainstBox(px, pz, radius, box)
      px = next.x
      pz = next.z
      moved = true
    }
    if (!moved) {
      break
    }
  }

  if (overlapsAny(px, pz, walls, radius)) {
    for (const box of walls) {
      if (!circleOverlapsAabb(px, pz, radius + 0.001, box)) {
        continue
      }
      const next = resolveAgainstBox(px, pz, radius + 0.002, box)
      px = next.x
      pz = next.z
    }
  }

  return { x: px, z: pz }
}

export function tryMove(
  x: number,
  z: number,
  dx: number,
  dz: number,
  walls: readonly Aabb[],
  radius = PLAYER_RADIUS,
): { x: number; z: number } {
  const stepped = resolveCollision(x + dx, z + dz, walls, radius)
  if (!overlapsAny(stepped.x, stepped.z, walls, radius)) {
    return stepped
  }
  const slideX = resolveCollision(x + dx, z, walls, radius)
  if (!overlapsAny(slideX.x, slideX.z, walls, radius)) {
    return slideX
  }
  const slideZ = resolveCollision(x, z + dz, walls, radius)
  if (!overlapsAny(slideZ.x, slideZ.z, walls, radius)) {
    return slideZ
  }
  return resolveCollision(x, z, walls, radius)
}
