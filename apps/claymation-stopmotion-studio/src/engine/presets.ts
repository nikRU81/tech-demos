import { capturePose } from './stopMotionTimeline.ts'
import type { ClayPart, PresetId, StudioDocument, Vec3 } from './types.ts'

function v(x: number, y: number, z: number): Vec3 {
  return { x, y, z }
}

function part(
  id: string,
  name: string,
  kind: ClayPart['kind'],
  color: number,
  position: Vec3,
  size: number,
  extras: Partial<ClayPart> = {},
): ClayPart {
  return {
    id,
    name,
    kind,
    color,
    position,
    rotation: extras.rotation ?? v(0, 0, 0),
    scale: extras.scale ?? v(1, 1, 1),
    squish: extras.squish ?? 1,
    size,
  }
}

const TABLETOP_PARTS: ClayPart[] = [
  part('table', 'Стол', 'box', 0xc48a58, v(0, 0.02, 0), 0.42, { scale: v(2.6, 0.28, 1.7) }),
  part('mug', 'Кружка', 'cylinder', 0xd8453b, v(-0.55, 0.22, 0.18), 0.2),
  part('apple', 'Яблоко', 'sphere', 0x7fae58, v(0.15, 0.28, 0.28), 0.18),
  part('book', 'Книга', 'box', 0x5a9fd6, v(0.62, 0.16, -0.12), 0.22, { scale: v(1.35, 0.32, 0.95) }),
  part('plant', 'Горшок', 'cone', 0xf29e4c, v(-0.95, 0.16, -0.35), 0.16),
  part('leaf', 'Лист', 'drop', 0x3f8f4a, v(-0.95, 0.42, -0.35), 0.14),
  part('pebble', 'Камень', 'ellipsoid', 0x9a8f86, v(0.78, 0.16, 0.38), 0.13),
]

const CHARACTER_PARTS: ClayPart[] = [
  part('body', 'Туловище', 'ellipsoid', 0xf2c14e, v(0, 0.16, 0), 0.36),
  part('head', 'Голова', 'sphere', 0xf6d48a, v(0, 0.7, 0.02), 0.26),
  part('armL', 'Левая рука', 'capsule', 0xf2c14e, v(-0.42, 0.28, 0.04), 0.11, {
    rotation: v(0, 0, 0.85),
  }),
  part('armR', 'Правая рука', 'capsule', 0xf2c14e, v(0.42, 0.28, 0.04), 0.11, {
    rotation: v(0, 0, -0.85),
  }),
  part('hat', 'Шляпа', 'cylinder', 0xd8453b, v(0, 1.16, 0), 0.18, { scale: v(1.2, 0.42, 1.2) }),
  part('nose', 'Нос', 'sphere', 0xd8453b, v(0, 0.9, 0.24), 0.055),
  part('footL', 'Левая ступня', 'ellipsoid', 0x5a9fd6, v(-0.16, 0.02, 0.1), 0.12),
  part('footR', 'Правая ступня', 'ellipsoid', 0x5a9fd6, v(0.16, 0.02, 0.1), 0.12),
]

const TITLE_PARTS: ClayPart[] = [
  part('stand', 'Подставка', 'box', 0xc48a58, v(0, 0.02, 0), 0.34, { scale: v(3.1, 0.24, 1.05) }),
  part('heart', 'Сердце', 'sphere', 0xd8453b, v(-1.42, 0.22, 0.28), 0.13),
]

function tabletopPoses() {
  const rest = capturePose(TABLETOP_PARTS, 0, 'Покой', 'table-0')
  const lifted = TABLETOP_PARTS.map((item) =>
    item.id === 'apple'
      ? { ...item, position: v(0.15, 0.52, 0.28), squish: 1.12 }
      : item.id === 'mug'
        ? { ...item, rotation: v(0, 0.35, 0.08) }
        : item,
  )
  const mid = capturePose(lifted, 1.2, 'Яблоко вверх', 'table-1')
  const end = capturePose(TABLETOP_PARTS, 2.4, 'Покой', 'table-2')
  return [rest, mid, end]
}

function characterPoses() {
  const rest = capturePose(CHARACTER_PARTS, 0, 'Стойка', 'char-0')
  const wave = CHARACTER_PARTS.map((item) =>
    item.id === 'armR'
      ? { ...item, rotation: v(-0.2, 0, -2.1), position: v(0.46, 0.58, 0.08) }
      : item.id === 'head'
        ? { ...item, rotation: v(0, 0.35, 0.08) }
        : item.id === 'hat'
          ? { ...item, rotation: v(0, 0.35, 0.08), position: v(0.04, 1.18, 0) }
          : item.id === 'nose'
            ? { ...item, position: v(0.04, 0.92, 0.24) }
            : item,
  )
  const mid = capturePose(wave, 1, 'Приветствие', 'char-1')
  const hop = CHARACTER_PARTS.map((item) => ({
    ...item,
    position: v(item.position.x, item.position.y + 0.22, item.position.z),
    squish: item.id === 'body' ? 1.14 : item.squish,
  }))
  const up = capturePose(hop, 1.8, 'Прыжок', 'char-2')
  const end = capturePose(CHARACTER_PARTS, 2.6, 'Стойка', 'char-3')
  return [rest, mid, up, end]
}

function titlePoses() {
  const rest = capturePose(TITLE_PARTS, 0, 'Покой', 'title-0')
  const beat = TITLE_PARTS.map((item) =>
    item.id === 'heart' ? { ...item, squish: 1.18, scale: v(1.12, 1.12, 1.12) } : item,
  )
  return [rest, capturePose(beat, 0.8, 'Удар', 'title-1'), capturePose(TITLE_PARTS, 1.6, 'Покой', 'title-2')]
}

export const PRESET_ORDER: PresetId[] = ['tabletop', 'titles', 'character']

export const PRESET_TITLES: Record<PresetId, string> = {
  tabletop: 'Настольная декорация',
  titles: 'Объёмные 3D-титры',
  character: 'Персонаж',
}

export function documentForPreset(presetId: PresetId): StudioDocument {
  switch (presetId) {
    case 'tabletop':
      return {
        presetId,
        parts: TABLETOP_PARTS.map((item) => ({ ...item, position: { ...item.position } })),
        selectedPartId: 'apple',
        material: { prints: 0.72, detail: 1.15, shine: 0.32, boil: 0.005 },
        blend: 0.08,
        light: 'golden',
        titles: {
          text: 'СТУДИЯ',
          style: 'puffy',
          weight: 0.1,
          depth: 0.28,
          colors: [0xd8453b, 0xf29e4c, 0xf3c871, 0x7fae58, 0x5a9fd6, 0xb07cc6],
        },
        fps: 12,
        jitter: true,
        poses: tabletopPoses(),
        duration: 2.4,
      }
    case 'titles':
      return {
        presetId,
        parts: TITLE_PARTS.map((item) => ({ ...item, position: { ...item.position } })),
        selectedPartId: 'heart',
        material: { prints: 0.64, detail: 1, shine: 0.4, boil: 0.004 },
        blend: 0.06,
        light: 'studio',
        titles: {
          text: 'ПРИВЕТ',
          style: 'coil',
          weight: 0.1,
          depth: 0.26,
          colors: [0xd8453b, 0xf29e4c, 0x7fae58, 0x5a9fd6, 0xb07cc6, 0xf3c871],
        },
        fps: 12,
        jitter: true,
        poses: titlePoses(),
        duration: 1.6,
      }
    case 'character':
      return {
        presetId,
        parts: CHARACTER_PARTS.map((item) => ({ ...item, position: { ...item.position } })),
        selectedPartId: 'head',
        material: { prints: 0.78, detail: 1.2, shine: 0.28, boil: 0.006 },
        blend: 0.1,
        light: 'morning',
        titles: {
          text: 'ГЕРОЙ',
          style: 'slab',
          weight: 0.09,
          depth: 0.24,
          colors: [0xf3c871, 0xd8453b, 0x5a9fd6, 0x7fae58, 0xb07cc6],
        },
        fps: 12,
        jitter: true,
        poses: characterPoses(),
        duration: 2.6,
      }
    default: {
      const exhaustive: never = presetId
      throw new Error(`Неизвестная сцена: ${exhaustive}`)
    }
  }
}

export function nextPartId(parts: ClayPart[]): string {
  return `part-${parts.length + 1}-${Math.round(parts.length * 17 + 3)}`
}
