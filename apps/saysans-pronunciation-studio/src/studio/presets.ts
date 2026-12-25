export const PRESET_IDS = ['ough', 'homographs', 'silent', 'paragraph'] as const

export type PresetId = (typeof PRESET_IDS)[number]

export type PresetPack = {
  id: PresetId
  title: string
  text: string
}

export const PRESET_PACKS: readonly PresetPack[] = [
  {
    id: 'ough',
    title: 'Коварные -ough',
    text: 'Though, through, tough, cough, thorough, bough, ought, drought.',
  },
  {
    id: 'homographs',
    title: 'Два чтения',
    text: [
      'They record a song. They play a record.',
      'Close the door. Stand close to me.',
      'A tear fell. Do not tear the page.',
      'I read it yesterday. I will read it tomorrow.',
      'Lead the team. Heavy as lead.',
    ].join('\n'),
  },
  {
    id: 'silent',
    title: 'Немые буквы',
    text: 'island, knight, psychology, receipt, subtle, Wednesday, colonel, choir, debris, pneumonia, yacht.',
  },
  {
    id: 'paragraph',
    title: 'Короткий абзац',
    text: 'Though the knight thought the island was quiet, he heard a cough through the drought. Yesterday I read a receipt for a subtle choir, and tomorrow I will read it again. Lead the team, but do not tear the page.',
  },
]

export const DEFAULT_PRESET_ID: PresetId = 'paragraph'

export function presetById(id: PresetId): PresetPack {
  const pack = PRESET_PACKS.find((item) => item.id === id)
  if (!pack) {
    throw new Error(`Unknown preset: ${id}`)
  }
  return pack
}

export function defaultStudioText(): string {
  return presetById(DEFAULT_PRESET_ID).text
}
