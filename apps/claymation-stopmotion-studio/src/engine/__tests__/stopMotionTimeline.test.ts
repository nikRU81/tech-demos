import { describe, expect, test } from 'bun:test'
import {
  applyJitter,
  capturePose,
  createClock,
  deletePose,
  frameIndex,
  interpolatePose,
  pauseClock,
  playClock,
  posedParts,
  scrubClock,
  setClockFps,
  snapTime,
  tickClock,
  upsertPose,
} from '../stopMotionTimeline.ts'
import { documentForPreset } from '../presets.ts'

describe('stopMotionTimeline', () => {
  test('snaps time onto 8, 12 and 24 fps frames', () => {
    expect(snapTime(0.1, 12, 2.4)).toBeCloseTo(1 / 12)
    expect(snapTime(0.1, 8, 2.4)).toBeCloseTo(1 / 8)
    expect(snapTime(0.1, 24, 2.4)).toBeCloseTo(2 / 24)
    expect(frameIndex(0.5, 12, 2.4)).toBe(6)
  })

  test('play advances only while the clock is running', () => {
    let clock = createClock(12, 2.4)
    clock = tickClock(clock, 0.2)
    expect(clock.time).toBe(0)
    clock = playClock(clock)
    clock = tickClock(clock, 0.2)
    expect(clock.time).toBeCloseTo(0.2)
    clock = pauseClock(clock)
    const held = clock.time
    clock = tickClock(clock, 0.4)
    expect(clock.time).toBe(held)
  })

  test('small frame steps accumulate instead of snapping back to zero', () => {
    let clock = playClock(createClock(12, 2.4))
    for (let i = 0; i < 30; i += 1) {
      clock = tickClock(clock, 0.016)
    }
    expect(clock.time).toBeGreaterThan(0.4)
    expect(clock.frame).toBeGreaterThan(4)
  })

  test('scrub holds a stepped frame and fps changes keep the pose', () => {
    let clock = scrubClock(createClock(12, 2.4), 0.51)
    expect(clock.mode).toBe('scrubbing')
    expect(clock.time).toBeCloseTo(6 / 12)
    clock = setClockFps(clock, 24)
    expect(clock.fps).toBe(24)
    expect(clock.time).toBeCloseTo(12 / 24)
  })

  test('interpolates between neighbouring poses', () => {
    const document = documentForPreset('character')
    const mixed = interpolatePose(document.poses, 0.5, document.parts)
    const head = mixed.head
    expect(head).toBeDefined()
    expect(head.rotation.y).toBeGreaterThan(0)
    expect(head.rotation.y).toBeLessThan(0.35)
  })

  test('adds, updates and deletes poses', () => {
    const document = documentForPreset('tabletop')
    const extra = capturePose(document.parts, 0.6, 'Середина', 'extra')
    const added = upsertPose(document.poses, extra)
    expect(added.some((pose) => pose.id === 'extra')).toBe(true)
    const moved = capturePose(
      document.parts.map((part) =>
        part.id === 'apple' ? { ...part, position: { ...part.position, y: 0.9 } } : part,
      ),
      0.6,
      'Середина',
      'extra',
    )
    const updated = upsertPose(added, moved)
    expect(updated.find((pose) => pose.id === 'extra')?.parts.apple.position.y).toBe(0.9)
    expect(deletePose(updated, 'extra').some((pose) => pose.id === 'extra')).toBe(false)
  })

  test('jitter changes a pose on a later frame and stays still when off', () => {
    const pose = {
      position: { x: 0, y: 0.3, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      squish: 1,
    }
    const still = applyJitter(pose, 4, 'apple', false)
    expect(still).toEqual(pose)
    const shaken = applyJitter(pose, 4, 'apple', true)
    expect(shaken.position.x).not.toBe(0)
  })

  test('posed parts stay on the stepped clock', () => {
    const document = documentForPreset('tabletop')
    const posed = posedParts(document.parts, document.poses, 0.11, 12, document.duration, false)
    expect(posed).toHaveLength(document.parts.length)
    expect(posed.find((part) => part.id === 'apple')?.position.y).toBeGreaterThan(0.27)
  })
})
