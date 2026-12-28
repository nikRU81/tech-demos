import { describe, expect, test } from 'bun:test'
import { documentForScene, VFX_LOOKS } from '../presets.ts'
import {
  generateLightningPath,
  MAX_PARTICLES,
  sampleTurbulence,
  stepParticleEmitter,
  VFX_PRESETS,
} from '../vfx.ts'

describe('vfx', () => {
  test('five named presets exist', () => {
    expect(VFX_PRESETS.fire.title).toBe('Пламя и искры')
    expect(VFX_PRESETS.smoke.title).toBe('Объёмный дым')
    expect(VFX_PRESETS.lightning.title).toBe('Разряд молнии')
    expect(VFX_PRESETS.plume.title).toBe('Ракетный факел')
    expect(VFX_PRESETS.weather.title).toBe('Дождь и снег')
  })

  test('each vfx look carries its own colors and blend mode', () => {
    expect(VFX_LOOKS.fire.colorStart).toBe('#ffb347')
    expect(VFX_LOOKS.fire.blendMode).toBe('additive')
    expect(VFX_LOOKS.smoke.blendMode).toBe('alpha')
    expect(VFX_LOOKS.weather.particleSize).toBeGreaterThan(1.5)
    expect(documentForScene('stage').vfx.preset).toBe('fire')
    expect(VFX_LOOKS.plume.preset).toBe('plume')
  })

  test('turbulence is deterministic and finite', () => {
    const a = sampleTurbulence(1.2, 0.4, -0.7, 2)
    const b = sampleTurbulence(1.2, 0.4, -0.7, 2)
    expect(a).toEqual(b)
    expect(Number.isFinite(a.x + a.y + a.z)).toBe(true)
  })

  test('emitter spawns particles and respects the cap', () => {
    const uniforms = documentForScene('starship').vfx
    let particles = stepParticleEmitter([], 0.2, 0, uniforms)
    expect(particles.length).toBeGreaterThan(0)
    for (let i = 0; i < 40; i++) {
      particles = stepParticleEmitter(particles, 0.05, i * 0.05, {
        ...uniforms,
        emissionRate: 400,
      })
    }
    expect(particles.length).toBeLessThanOrEqual(MAX_PARTICLES)
    expect(particles.length).toBeGreaterThan(20)
  })

  test('particles age and expire', () => {
    const uniforms = {
      ...documentForScene('stage').vfx,
      lifetime: 0.3,
      emissionRate: 40,
    }
    let particles = stepParticleEmitter([], 0.2, 0, uniforms)
    const born = particles.length
    particles = stepParticleEmitter(particles, 0.5, 0.5, { ...uniforms, emissionRate: 0 })
    expect(born).toBeGreaterThan(0)
    expect(particles.length).toBe(0)
  })

  test('lightning path keeps endpoints and adds jagged samples', () => {
    const path = generateLightningPath({ x: 0, y: 10, z: 0 }, { x: 0, y: 0, z: 0 }, 4, 10)
    expect(path[0]).toEqual({ x: 0, y: 10, z: 0 })
    expect(path[path.length - 1]).toEqual({ x: 0, y: 0, z: 0 })
    expect(path.length).toBe(11)
    expect(path.some((point) => point.x !== 0 || point.z !== 0)).toBe(true)
  })
})
