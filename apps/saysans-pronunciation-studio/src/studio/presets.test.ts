import { describe, expect, test } from 'bun:test'
import { DEFAULT_PRESET_ID, PRESET_IDS, PRESET_PACKS, defaultStudioText, presetById } from './presets'

describe('preset packs', () => {
  test('lists the four required packs', () => {
    expect([...PRESET_IDS]).toEqual(['ough', 'homographs', 'silent', 'paragraph'])
    expect(PRESET_PACKS.map((pack) => pack.id)).toEqual([...PRESET_IDS])
  })

  test('ough pack contains the tricky spellings', () => {
    const text = presetById('ough').text.toLowerCase()
    for (const word of ['though', 'through', 'tough', 'cough', 'thorough', 'bough', 'ought', 'drought']) {
      expect(text).toContain(word)
    }
  })

  test('homograph pack keeps neighboring words that flip pronunciation', () => {
    const text = presetById('homographs').text
    expect(text).toContain('They record a song.')
    expect(text).toContain('They play a record.')
    expect(text).toContain('Close the door.')
    expect(text).toContain('Stand close to me.')
    expect(text).toContain('A tear fell.')
    expect(text).toContain('Do not tear the page.')
    expect(text).toContain('I read it yesterday.')
    expect(text).toContain('I will read it tomorrow.')
    expect(text).toContain('Lead the team.')
    expect(text).toContain('Heavy as lead.')
  })

  test('silent-letter pack lists the required words', () => {
    const text = presetById('silent').text.toLowerCase()
    for (const word of [
      'island',
      'knight',
      'psychology',
      'receipt',
      'subtle',
      'wednesday',
      'colonel',
      'choir',
      'debris',
      'pneumonia',
      'yacht',
    ]) {
      expect(text).toContain(word)
    }
  })

  test('paragraph pack is a short English passage', () => {
    const text = presetById('paragraph').text
    expect(text.length).toBeGreaterThan(80)
    expect(text).toMatch(/[A-Za-z]/)
    expect(defaultStudioText()).toBe(text)
    expect(DEFAULT_PRESET_ID).toBe('paragraph')
  })
})
