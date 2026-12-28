import type { AccentId, GroundId } from '../domain/types.ts'
import { ACCENTS } from '../domain/types.ts'

export type Palette = {
  ground: string
  ink: string
  secondary: string
  hairline: string
  mute: string
  accent: string
}

export function accentHex(id: AccentId): string {
  const found = ACCENTS.find((item) => item.id === id)
  return found ? found.hex : ACCENTS[0].hex
}

export function palette(ground: GroundId, accent: AccentId): Palette {
  if (ground === 'keynote') {
    return {
      ground: '#0B0D11',
      ink: '#F2F3F4',
      secondary: '#A8ADB3',
      hairline: '#2A2E35',
      mute: '#6B7078',
      accent: accentHex(accent),
    }
  }
  return {
    ground: '#FFFFFF',
    ink: '#111111',
    secondary: '#575B5F',
    hairline: '#D8DCE0',
    mute: '#8B9096',
    accent: accentHex(accent),
  }
}

export const NEUTRAL_HEX = new Set([
  '#FFFFFF',
  '#0B0D11',
  '#111111',
  '#575B5F',
  '#D8DCE0',
  '#F5F5F7',
  '#F2F3F4',
  '#A8ADB3',
  '#2A2E35',
  '#6B7078',
  '#8B9096',
  '#000000',
  '#E8EAED',
  '#3A3F46',
])
