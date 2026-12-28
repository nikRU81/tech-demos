import { describe, expect, it } from 'vitest'
import { PRESETS, defaultCode, presetById } from '../domain/presets.ts'
import { parseAssertFailure } from './contracts.ts'
import { evaluateScript, glbMagic, stlLooksValid } from './evaluate.ts'

describe('sculta-3d WASM presets', () => {
  it('compiles all four presets and returns GLB bytes with a glTF header', async () => {
    for (const preset of PRESETS) {
      const result = await evaluateScript(preset.build(preset.defaults))
      expect(result.kind, preset.id).toBe('ok')
      if (result.kind === 'error') continue
      expect(result.glb.byteLength).toBeGreaterThan(100)
      expect(glbMagic(result.glb)).toBe('glTF')
      expect(result.mesh.triangles).toBeGreaterThan(0)
      expect(result.contracts.every((check) => check.status === 'pass')).toBe(true)
    }
  })

  it('changes generated Sculta-Pipe code and mesh size when a parameter moves', async () => {
    const flange = presetById('flange')
    const base = flange.build(flange.defaults)
    const grown = flange.build({ ...flange.defaults, od: 150 })
    expect(grown).not.toBe(base)
    expect(grown).toContain('od = 150')

    const first = await evaluateScript(base)
    const second = await evaluateScript(grown)
    expect(first.kind).toBe('ok')
    expect(second.kind).toBe('ok')
    if (first.kind === 'error' || second.kind === 'error') return
    expect(second.mesh.sizeMm[0]).toBeGreaterThan(first.mesh.sizeMm[0] + 20)

    const odd = await evaluateScript(flange.build({ ...flange.defaults, od: 161 }))
    expect(odd.kind).toBe('ok')
    if (odd.kind === 'error') return
    expect(odd.mesh.sizeMm[0]).toBeGreaterThan(160)
    expect(odd.contracts.every((check) => check.status === 'pass')).toBe(true)
    expect(odd.contracts.some((check) => check.detail.includes('контуров сечения'))).toBe(true)
  })

  it('catches a real failing assert and formats the millimetre delta', async () => {
    const hinge = presetById('hinge')
    const broken = hinge.build({ ...hinge.defaults, gap: 0.4 })
    const result = await evaluateScript(broken)
    expect(result.kind).toBe('contract')
    if (result.kind !== 'contract') return
    const failed = result.contracts.find((check) => check.status === 'fail')
    expect(failed?.message).toBe('зазор стойки')
    expect(failed?.deltaMm).toBeCloseTo(-1.6, 3)
    expect(failed?.detail).toContain('дельта')
    expect(parseAssertFailure(result.diagnostic)?.deltaMm).toBeCloseTo(-1.6, 3)
    expect(glbMagic(result.glb)).toBe('glTF')
  })

  it('exports valid STL from the same WASM session', async () => {
    const result = await evaluateScript(defaultCode('bracket'))
    expect(result.kind).toBe('ok')
    if (result.kind === 'error') return
    expect(stlLooksValid(result.stl)).toBe(true)
  })
})
