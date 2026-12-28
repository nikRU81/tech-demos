import { describe, expect, test } from 'bun:test'
import { documentForScene } from '../presets.ts'
import { computeRelightingRig, MATERIAL_LABELS } from '../relight.ts'

describe('relight', () => {
  test('material labels are the four studio finishes', () => {
    expect(MATERIAL_LABELS.metal).toBe('Шлифованный металл')
    expect(MATERIAL_LABELS.basalt).toBe('Мокрый базальт')
    expect(MATERIAL_LABELS.glass).toBe('Архитектурное стекло')
    expect(MATERIAL_LABELS.concrete).toBe('Матовый бетон')
  })

  test('day rig is brighter than night rig', () => {
    const ocean = documentForScene('ocean')
    const storm = documentForScene('storm')
    const day = computeRelightingRig(45, 180, ocean.relight, ocean.vfx)
    const night = computeRelightingRig(-5, 300, storm.relight, storm.vfx)
    expect(day.keyIntensity).toBeGreaterThan(night.keyIntensity)
    expect(day.sunDirection.y).toBeGreaterThan(night.sunDirection.y)
  })

  test('lightning vfx raises the synced point light', () => {
    const stage = documentForScene('stage')
    const fire = computeRelightingRig(18, 40, stage.relight, { ...stage.vfx, preset: 'fire' })
    const lightning = computeRelightingRig(18, 40, stage.relight, { ...stage.vfx, preset: 'lightning' })
    expect(lightning.vfxIntensity).toBeGreaterThan(fire.vfxIntensity)
  })

  test('exposure and fog stay inside the rig clamps', () => {
    const ocean = documentForScene('ocean')
    const rig = computeRelightingRig(6, 240, { ...ocean.relight, exposure: 9, fogDensity: 1 }, ocean.vfx)
    expect(rig.exposure).toBe(2.4)
    expect(rig.fogDensity).toBe(0.08)
  })
})
