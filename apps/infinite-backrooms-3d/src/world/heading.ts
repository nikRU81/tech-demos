export function cameraForward(yaw: number): { x: number; z: number } {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) }
}

export function wishMove(
  yaw: number,
  forward: number,
  strafe: number,
): { dx: number; dz: number } {
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  return {
    dx: sin * forward + cos * strafe,
    dz: -cos * forward + sin * strafe,
  }
}
