import { describe, expect, test } from 'bun:test'
import { documentForPreset, PRESET_ORDER, PRESET_TITLES } from '../presets.ts'
import { glbFileName, snapshotFileName } from '../glbExport.ts'

describe('presets', () => {
  test('three curated scenes keep Russian titles and pose tracks', () => {
    expect(PRESET_ORDER).toEqual(['tabletop', 'titles', 'character'])
    expect(PRESET_TITLES.tabletop).toBe('Настольная декорация')
    expect(PRESET_TITLES.titles).toBe('Объёмные 3D-титры')
    expect(PRESET_TITLES.character).toBe('Персонаж')
    for (const id of PRESET_ORDER) {
      const document = documentForPreset(id)
      expect(document.parts.length).toBeGreaterThan(1)
      expect(document.poses.length).toBeGreaterThan(1)
      expect(document.fps).toBe(12)
    }
  })

  test('export names stay stable', () => {
    expect(snapshotFileName('titles')).toBe('clay-studio-titles.png')
    expect(glbFileName('character')).toBe('clay-studio-character.glb')
  })
})
