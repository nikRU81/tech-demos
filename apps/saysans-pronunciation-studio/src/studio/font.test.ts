import { describe, expect, test } from 'bun:test'
import {
  clampFontSize,
  clampHelp,
  DEFAULT_FONT_SIZE,
  DEFAULT_HELP,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  fontVariationSettings,
  HELP_PRESETS,
  saySansTextStyle,
} from './font'

describe('HELP axis', () => {
  test('clamps values into 0..100 and rounds', () => {
    expect(clampHelp(-4)).toBe(0)
    expect(clampHelp(140)).toBe(100)
    expect(clampHelp(34.6)).toBe(35)
    expect(clampHelp(Number.NaN)).toBe(DEFAULT_HELP)
  })

  test('formats font-variation-settings for the HELP axis', () => {
    expect(fontVariationSettings(0)).toBe('"HELP" 0')
    expect(fontVariationSettings(35)).toBe('"HELP" 35')
    expect(fontVariationSettings(65)).toBe('"HELP" 65')
    expect(fontVariationSettings(100)).toBe('"HELP" 100')
    expect(fontVariationSettings(101)).toBe('"HELP" 100')
  })

  test('exposes the four quick HELP presets', () => {
    expect([...HELP_PRESETS]).toEqual([0, 35, 65, 100])
  })

  test('builds Say Sans style with HELP and generous line height', () => {
    const style = saySansTextStyle(65, 40)
    expect(style.fontFamily).toContain('Say Sans')
    expect(style.fontVariationSettings).toBe('"HELP" 65')
    expect(style.fontSize).toBe('40px')
    expect(style.lineHeight).toBe(1.85)
  })
})

describe('font size', () => {
  test('clamps the size slider', () => {
    expect(clampFontSize(10)).toBe(FONT_SIZE_MIN)
    expect(clampFontSize(90)).toBe(FONT_SIZE_MAX)
    expect(clampFontSize(Number.NaN)).toBe(DEFAULT_FONT_SIZE)
  })
})
