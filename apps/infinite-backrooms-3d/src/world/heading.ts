export function cameraForward(yaw: number): { x: number; z: number } {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) }
}

export function wishMove(
  yaw: number,
  forward: number,
  strafe: number,
): { dx: number; dz: number } {
  const look = cameraForward(yaw)
  return {
    dx: look.x * forward - look.z * strafe,
    dz: look.z * forward + look.x * strafe,
  }
}
