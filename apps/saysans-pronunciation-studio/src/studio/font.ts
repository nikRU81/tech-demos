export const HELP_MIN = 0
export const HELP_MAX = 100
export const HELP_PRESETS = [0, 35, 65, 100] as const
export const FONT_SIZE_MIN = 22
export const FONT_SIZE_MAX = 56
export const DEFAULT_FONT_SIZE = 36
export const DEFAULT_HELP = 100
export const SAY_SANS_FAMILY = 'Say Sans'
export const SAY_SANS_LINE_HEIGHT = 1.85

export type HelpPreset = (typeof HELP_PRESETS)[number]

export function clampHelp(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_HELP
  return Math.min(HELP_MAX, Math.max(HELP_MIN, Math.round(value)))
}

export function clampFontSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_FONT_SIZE
  return Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(value)))
}

export function fontVariationSettings(help: number): string {
  return `"HELP" ${clampHelp(help)}`
}

export function saySansTextStyle(help: number, fontSizePx: number) {
  return {
    fontFamily: `"${SAY_SANS_FAMILY}", sans-serif`,
    fontVariationSettings: fontVariationSettings(help),
    fontSize: `${clampFontSize(fontSizePx)}px`,
    lineHeight: SAY_SANS_LINE_HEIGHT,
  } as const
}
