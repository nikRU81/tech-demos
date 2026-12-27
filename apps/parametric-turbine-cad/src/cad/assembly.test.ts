import { describe, expect, test } from 'bun:test'
import { compileAssembly } from './assembly'
import { expectedRotorBlades } from './params'
import { exportAsciiStl, exportBinaryStl, assemblyTriangleCount } from './stl'
import { DEFAULT_SPEC } from './types'

describe('compileAssembly', () => {
  test('counts solids and rotor blades from the typed spec', () => {
    const model = compileAssembly(DEFAULT_SPEC)
    expect(model.totals.rotorBladeCount).toBe(expectedRotorBlades(DEFAULT_SPEC))
    expect(model.totals.partCount).toBe(DEFAULT_SPEC.compressorStages + DEFAULT_SPEC.turbineStages + 5)
    expect(model.totals.solidCount).toBeGreaterThan(model.totals.rotorBladeCount)
    const compressor = model.parts.find((part) => part.id === 'compressor-1')
    expect(compressor?.bladeCount).toBe(DEFAULT_SPEC.bladesPerStage)
    expect(compressor?.solidCount).toBe(1 + DEFAULT_SPEC.bladesPerStage + DEFAULT_SPEC.bladesPerStage + 2)
  })

  test('every stage has positive volume and mass', () => {
    const model = compileAssembly(DEFAULT_SPEC)
    for (const part of model.parts) {
      expect(part.volumeM3).toBeGreaterThan(0)
      expect(part.massKg).toBeGreaterThan(0)
    }
    expect(model.totals.massKg).toBeGreaterThan(0)
  })

  test('parameter updates stay deterministic', () => {
    const next = {
      ...DEFAULT_SPEC,
      compressorStages: 4,
      bladesPerStage: 20,
      turbineStages: 2,
      rotorDiameterM: 0.9,
    }
    const a = compileAssembly(next)
    const b = compileAssembly(next)
    expect(a.totals).toEqual(b.totals)
    expect(a.solids[0]?.mesh.positions[0]).toBe(b.solids[0]?.mesh.positions[0])
    expect(a.totals.rotorBladeCount).toBe(expectedRotorBlades(next))
    const grown = compileAssembly({ ...next, compressorStages: 8, bladesPerStage: 40 })
    expect(grown.totals.rotorBladeCount).toBeGreaterThan(a.totals.rotorBladeCount)
    expect(grown.totals.solidCount).toBeGreaterThan(a.totals.solidCount)
  })

  test('exports valid ASCII and binary STL', () => {
    const model = compileAssembly({
      ...DEFAULT_SPEC,
      compressorStages: 3,
      bladesPerStage: 16,
      turbineStages: 2,
    })
    const ascii = exportAsciiStl(model)
    expect(ascii.startsWith('solid ')).toBe(true)
    expect(ascii.includes('facet normal')).toBe(true)
    expect(ascii.includes('endsolid ')).toBe(true)
    const binary = exportBinaryStl(model)
    const view = new DataView(binary)
    const triangles = view.getUint32(80, true)
    expect(triangles).toBe(assemblyTriangleCount(model))
    expect(binary.byteLength).toBe(84 + triangles * 50)
  })
})
