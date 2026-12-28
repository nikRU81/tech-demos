import { describe, expect, test } from 'bun:test'
import { computeFresnelSchlick, DEFAULT_WAVES, evaluateGerstnerWave } from '../water.ts'

describe('water', () => {
  test('fresnel is f0 at normal incidence and rises at grazing angles', () => {
    expect(computeFresnelSchlick(1, 0.02)).toBeCloseTo(0.02, 5)
    expect(computeFresnelSchlick(0, 0.02)).toBeCloseTo(1, 5)
    expect(computeFresnelSchlick(0.2)).toBeGreaterThan(computeFresnelSchlick(0.8))
  })

  test('gerstner sample stays finite and produces a unit-ish normal', () => {
    const sample = evaluateGerstnerWave(3, -2, 1.25, DEFAULT_WAVES, 1, 1, 1)
    expect(Number.isFinite(sample.x)).toBe(true)
    expect(Number.isFinite(sample.y)).toBe(true)
    expect(Number.isFinite(sample.z)).toBe(true)
    const nLen = Math.hypot(sample.nx, sample.ny, sample.nz)
    expect(nLen).toBeCloseTo(1, 5)
  })

  test('zero amplitude keeps the rest plane', () => {
    const sample = evaluateGerstnerWave(4, 5, 2, DEFAULT_WAVES, 0, 1, 1)
    expect(sample.x).toBeCloseTo(4, 5)
    expect(sample.y).toBeCloseTo(0, 5)
    expect(sample.z).toBeCloseTo(5, 5)
    expect(sample.ny).toBeCloseTo(1, 5)
  })

  test('time changes the displaced height', () => {
    const a = evaluateGerstnerWave(1, 1, 0, DEFAULT_WAVES, 1, 1, 1)
    const b = evaluateGerstnerWave(1, 1, 0.8, DEFAULT_WAVES, 1, 1, 1)
    expect(a.y).not.toBeCloseTo(b.y, 4)
  })
})
