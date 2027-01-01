import { describe, expect, test } from 'bun:test'
import { DeterministicClock, wrapTime } from './clock'

describe('DeterministicClock', () => {
  test('the same seek yields the same time', () => {
    const a = new DeterministicClock(24, 60)
    const b = new DeterministicClock(24, 60)
    a.seek(5.25)
    b.seek(5.25)
    expect(a.t).toBe(b.t)
    expect(a.t).toBeCloseTo(5.25)
  })

  test('step moves by one frame and pauses', () => {
    const clock = new DeterministicClock(24, 60, 1)
    clock.step(1)
    expect(clock.playing).toBe(false)
    expect(clock.t).toBeCloseTo(1 + 1 / 60)
  })

  test('advance wraps at duration', () => {
    const clock = new DeterministicClock(2, 60, 1.9)
    clock.advance(0.2)
    expect(clock.t).toBeCloseTo(0.1)
  })

  test('wrapTime maps negatives into range', () => {
    expect(wrapTime(-0.5, 24)).toBeCloseTo(23.5)
  })
})
