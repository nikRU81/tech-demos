import { describe, expect, test } from 'bun:test'
import { parseStudioDocument, presetFileName, serializeStudioDocument, snapshotFileName } from '../export.ts'
import { documentForScene, SCENE_PRESETS } from '../presets.ts'

describe('export', () => {
  test('four scene presets serialize and parse round-trip', () => {
    for (const id of ['ocean', 'stage', 'starship', 'storm'] as const) {
      const document = documentForScene(id)
      const json = serializeStudioDocument(document)
      const parsed = parseStudioDocument(json)
      expect(parsed).toEqual(document)
      expect(JSON.parse(json).target).toBe('3d-studio/packages/engine')
    }
  })

  test('preset titles match the studio scenes', () => {
    expect(SCENE_PRESETS.ocean.title).toBe('Океан и закатные облака')
    expect(SCENE_PRESETS.stage.title).toBe('Сцена VFX: молнии и пламя')
    expect(SCENE_PRESETS.starship.title).toBe('Стартовая площадка: факел')
    expect(SCENE_PRESETS.storm.title).toBe('Ночной шторм и дождь')
  })

  test('parser rejects a broken payload', () => {
    expect(() => parseStudioDocument('{"schemaVersion":2}')).toThrow()
    expect(() => parseStudioDocument('[]')).toThrow()
  })

  test('export file names stay stable', () => {
    expect(snapshotFileName('ocean')).toBe('vfx-studio-ocean.png')
    expect(presetFileName('starship')).toBe('vfx-studio-starship.json')
  })
})
