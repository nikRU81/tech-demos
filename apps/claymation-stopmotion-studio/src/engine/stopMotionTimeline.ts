import type {
  ClayPart,
  PartPose,
  Pose,
  StopMotionFps,
  TimelineMode,
  Vec3,
} from './types.ts'

export type TimelineClock = {
  fps: StopMotionFps
  duration: number
  mode: TimelineMode
  time: number
  frame: number
}

export function isStopMotionFps(value: number): value is StopMotionFps {
  return value === 8 || value === 12 || value === 24
}

export function frameCount(duration: number, fps: StopMotionFps): number {
  return Math.max(1, Math.round(duration * fps))
}

export function snapTime(time: number, fps: StopMotionFps, duration: number): number {
  const frames = frameCount(duration, fps)
  const wrapped = duration <= 0 ? 0 : ((time % duration) + duration) % duration
  const frame = Math.min(frames - 1, Math.max(0, Math.round(wrapped * fps)))
  return frame / fps
}

export function frameIndex(time: number, fps: StopMotionFps, duration: number): number {
  return Math.round(snapTime(time, fps, duration) * fps)
}

export function createClock(fps: StopMotionFps, duration: number): TimelineClock {
  return { fps, duration, mode: 'idle', time: 0, frame: 0 }
}

export function setClockFps(clock: TimelineClock, fps: StopMotionFps): TimelineClock {
  const time = snapTime(clock.time, fps, clock.duration)
  return { ...clock, fps, time, frame: frameIndex(time, fps, clock.duration) }
}

export function playClock(clock: TimelineClock): TimelineClock {
  return { ...clock, mode: 'playing' }
}

export function pauseClock(clock: TimelineClock): TimelineClock {
  return { ...clock, mode: 'idle' }
}

export function scrubClock(clock: TimelineClock, time: number): TimelineClock {
  const snapped = snapTime(time, clock.fps, clock.duration)
  return {
    ...clock,
    mode: 'scrubbing',
    time: snapped,
    frame: frameIndex(snapped, clock.fps, clock.duration),
  }
}

export function tickClock(clock: TimelineClock, dt: number): TimelineClock {
  if (clock.mode !== 'playing') {
    return clock
  }
  const duration = clock.duration
  const next = duration <= 0 ? 0 : ((clock.time + dt) % duration + duration) % duration
  return {
    ...clock,
    time: next,
    frame: frameIndex(next, clock.fps, duration),
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function lerpVec(a: Vec3, b: Vec3, t: number): Vec3 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) }
}

export function poseFromPart(part: ClayPart): PartPose {
  return {
    position: { ...part.position },
    rotation: { ...part.rotation },
    scale: { ...part.scale },
    squish: part.squish,
  }
}

export function capturePose(parts: ClayPart[], time: number, label: string, id: string): Pose {
  const mapped: Record<string, PartPose> = {}
  for (const part of parts) {
    mapped[part.id] = poseFromPart(part)
  }
  return { id, time, label, parts: mapped }
}

export function sortPoses(poses: Pose[]): Pose[] {
  return [...poses].sort((a, b) => a.time - b.time)
}

export function upsertPose(poses: Pose[], pose: Pose): Pose[] {
  const without = poses.filter((item) => item.id !== pose.id)
  return sortPoses([...without, pose])
}

export function deletePose(poses: Pose[], id: string): Pose[] {
  return poses.filter((pose) => pose.id !== id)
}

function mixPartPose(a: PartPose, b: PartPose, t: number): PartPose {
  return {
    position: lerpVec(a.position, b.position, t),
    rotation: lerpVec(a.rotation, b.rotation, t),
    scale: lerpVec(a.scale, b.scale, t),
    squish: lerp(a.squish, b.squish, t),
  }
}

export function interpolatePose(poses: Pose[], time: number, parts: ClayPart[]): Record<string, PartPose> {
  const fallback: Record<string, PartPose> = {}
  for (const part of parts) {
    fallback[part.id] = poseFromPart(part)
  }
  if (poses.length === 0) {
    return fallback
  }
  const ordered = sortPoses(poses)
  if (time <= ordered[0].time) {
    return { ...fallback, ...ordered[0].parts }
  }
  const last = ordered[ordered.length - 1]
  if (time >= last.time) {
    return { ...fallback, ...last.parts }
  }
  let left = ordered[0]
  let right = last
  for (let i = 0; i < ordered.length - 1; i += 1) {
    if (time >= ordered[i].time && time <= ordered[i + 1].time) {
      left = ordered[i]
      right = ordered[i + 1]
      break
    }
  }
  const span = Math.max(1e-6, right.time - left.time)
  const t = (time - left.time) / span
  const mixed: Record<string, PartPose> = { ...fallback }
  const ids = new Set([...Object.keys(left.parts), ...Object.keys(right.parts), ...Object.keys(fallback)])
  for (const id of ids) {
    const a = left.parts[id] ?? fallback[id]
    const b = right.parts[id] ?? fallback[id]
    if (a && b) {
      mixed[id] = mixPartPose(a, b, t)
    }
  }
  return mixed
}

export function hashJitter(frame: number, salt: string): number {
  let h = 2166136261
  const text = `${frame}:${salt}`
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) / 4294967295) * 2 - 1
}

export function applyJitter(pose: PartPose, frame: number, partId: string, enabled: boolean): PartPose {
  if (!enabled) {
    return pose
  }
  const wobble = 0.012
  return {
    position: {
      x: pose.position.x + hashJitter(frame, `${partId}:x`) * wobble,
      y: pose.position.y + hashJitter(frame, `${partId}:y`) * wobble * 0.45,
      z: pose.position.z + hashJitter(frame, `${partId}:z`) * wobble,
    },
    rotation: {
      x: pose.rotation.x + hashJitter(frame, `${partId}:rx`) * 0.018,
      y: pose.rotation.y + hashJitter(frame, `${partId}:ry`) * 0.02,
      z: pose.rotation.z + hashJitter(frame, `${partId}:rz`) * 0.018,
    },
    scale: pose.scale,
    squish: pose.squish + hashJitter(frame, `${partId}:s`) * 0.012,
  }
}

export function posedParts(
  parts: ClayPart[],
  poses: Pose[],
  time: number,
  fps: StopMotionFps,
  duration: number,
  jitter: boolean,
): ClayPart[] {
  const snapped = snapTime(time, fps, duration)
  const frame = frameIndex(snapped, fps, duration)
  const mixed = interpolatePose(poses, snapped, parts)
  return parts.map((part) => {
    const pose = applyJitter(mixed[part.id] ?? poseFromPart(part), frame, part.id, jitter)
    return {
      ...part,
      position: pose.position,
      rotation: pose.rotation,
      scale: pose.scale,
      squish: pose.squish,
    }
  })
}
