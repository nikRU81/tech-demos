import type { ParamMap, Preset, PresetId } from './types.ts'

function n(params: ParamMap, key: string): number {
  const value = params[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`нет параметра ${key}`)
  }
  return value
}

function fmt(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '')
}

export const PRESETS: Preset[] = [
  {
    id: 'flange',
    title: 'Фланец с радиальным массивом отверстий',
    summary: 'Диск, центральный канал и болтовой круг. Контракты держат диаметр, толщину, сквозные отверстия и перемычку.',
    params: [
      { key: 'od', label: 'Наружный диаметр', min: 116, max: 180, step: 1, unit: 'мм' },
      { key: 'bore', label: 'Диаметр канала', min: 20, max: 56, step: 1, unit: 'мм' },
      { key: 'bolts', label: 'Число отверстий', min: 4, max: 12, step: 1, unit: 'шт' },
      { key: 'pcd', label: 'Радиус болтового круга', min: 36, max: 50, step: 0.5, unit: 'мм' },
      { key: 'th', label: 'Толщина фланца', min: 8, max: 24, step: 0.5, unit: 'мм' },
    ],
    defaults: { od: 120, bore: 40, bolts: 8, pcd: 45, th: 14 },
    build: (params) => {
      const od = n(params, 'od')
      const bore = n(params, 'bore')
      const bolts = Math.round(n(params, 'bolts'))
      const pcd = n(params, 'pcd')
      const th = n(params, 'th')
      return `units("mm")
od = ${fmt(od)}
bore = ${fmt(bore)}
th = ${fmt(th)}
n = ${bolts}
pcd = ${fmt(pcd)}
hole_d = 11
flange = pipe(od/2, bore/2, th, segs=64) | align_z0(0)
  | cut(cyl(hole_d/2, th+8, segs=48, z0=-4), at=[(pcd*cos(2*pi*i/n), pcd*sin(2*pi*i/n), 0) for i in range(n)])
  | mat("steel", color=(0.55, 0.62, 0.72), metallic=0.85, roughness=0.28)
assert size_x(flange) == od, "наружный диаметр"
assert size_z(flange) == th, "толщина фланца"
assert section_loops(flange, th/2) == n + 2, "сквозные отверстия"
assert (pcd - hole_d/2 - bore/2) >= 8, "перемычка канал-отверстие"
assert (od/2 - pcd - hole_d/2) >= 4, "перемычка отверстие-край"
size_x(flange)
section(flange, th/2)
`
    },
  },
  {
    id: 'enclosure',
    title: 'Корпус с гладким SDF-блендингом',
    summary: 'Коробка, гладкое объединение бобышки и гладкий вырез канала. Контракты держат габарит и объём.',
    params: [
      { key: 'w', label: 'Ширина корпуса', min: 60, max: 110, step: 1, unit: 'мм' },
      { key: 'd', label: 'Глубина корпуса', min: 40, max: 80, step: 1, unit: 'мм' },
      { key: 'h', label: 'Высота корпуса', min: 22, max: 48, step: 1, unit: 'мм' },
      { key: 'blend', label: 'Радиус блендинга', min: 2, max: 7, step: 0.1, unit: 'мм' },
      { key: 'boss', label: 'Радиус бобышки', min: 8, max: 18, step: 0.5, unit: 'мм' },
    ],
    defaults: { w: 80, d: 50, h: 30, blend: 4, boss: 14 },
    build: (params) => {
      const w = n(params, 'w')
      const d = n(params, 'd')
      const h = n(params, 'h')
      const blend = n(params, 'blend')
      const boss = n(params, 'boss')
      return `units("mm")
w = ${fmt(w)}
d = ${fmt(d)}
h = ${fmt(h)}
blend = ${fmt(blend)}
boss = ${fmt(boss)}
body = box(w, d, h, z0=0)
  | smooth_add(sphere(boss, segs=16, rings=10), blend)
  | smooth_cut(cyl(6, d+10, segs=16, axis=y), 2)
  | mat("anodized", color=(0.22, 0.48, 0.52), metallic=0.7, roughness=0.34)
assert size_x(body) >= w - 0.5, "габарит X"
assert size_y(body) >= d - 0.5, "габарит Y"
assert volume(body) > 10000, "объём корпуса"
`
    },
  },
  {
    id: 'bracket',
    title: 'Монтажный кронштейн из 2D-эскиза',
    summary: 'Прямоугольный эскиз со скруглением, пазом и двумя отверстиями, выдавленный в тело.',
    params: [
      { key: 'length', label: 'Длина пластины', min: 56, max: 110, step: 1, unit: 'мм' },
      { key: 'width', label: 'Ширина пластины', min: 24, max: 52, step: 1, unit: 'мм' },
      { key: 'th', label: 'Толщина', min: 4, max: 12, step: 0.5, unit: 'мм' },
      { key: 'slot', label: 'Длина паза', min: 12, max: 36, step: 1, unit: 'мм' },
      { key: 'hole', label: 'Диаметр отверстий', min: 4, max: 10, step: 0.5, unit: 'мм' },
    ],
    defaults: { length: 78, width: 36, th: 6, slot: 22, hole: 6.5 },
    build: (params) => {
      const length = n(params, 'length')
      const width = n(params, 'width')
      const th = n(params, 'th')
      const slot = n(params, 'slot')
      const hole = n(params, 'hole')
      return `units("mm")
L = ${fmt(length)}
W = ${fmt(width)}
T = ${fmt(th)}
slot_l = ${fmt(slot)}
hole = ${fmt(hole)}
profile = rect2d(L, W) | fillet2d(4) | cut2d(slot2d(slot_l, 8)) | cut2d(circle2d(hole/2, at=(-L/2+10, 0))) | cut2d(circle2d(hole/2, at=(L/2-10, 0)))
bracket = extrude2d(profile, 0, T)
  | mat("alu", color=(0.72, 0.74, 0.76), metallic=0.8, roughness=0.3)
assert size_x(bracket) == L, "длина кронштейна"
assert size_y(bracket) == W, "ширина кронштейна"
assert size_z(bracket) == T, "толщина кронштейна"
assert section_loops(bracket, T/2) == 4, "контур и три выреза"
`
    },
  },
  {
    id: 'hinge',
    title: 'Кинематический узел с проверкой контрактов',
    summary: 'Основание, стойка и рычаг. Контракты проверяют посадку, зазор и поворот. Ползунок зазора ниже 2 мм нарушает контракт.',
    params: [
      { key: 'gap', label: 'Зазор стойки', min: 0.2, max: 6, step: 0.1, unit: 'мм' },
      { key: 'baseL', label: 'Длина основания', min: 54, max: 96, step: 1, unit: 'мм' },
      { key: 'postH', label: 'Высота стойки', min: 18, max: 40, step: 1, unit: 'мм' },
      { key: 'swing', label: 'Угол проверки поворота', min: 30, max: 110, step: 1, unit: 'град' },
    ],
    defaults: { gap: 2.4, baseL: 70, postH: 28, swing: 80 },
    build: (params) => {
      const gap = n(params, 'gap')
      const baseL = n(params, 'baseL')
      const postH = n(params, 'postH')
      const swing = Math.round(n(params, 'swing'))
      return `units("mm")
gap = ${fmt(gap)}
base_l = ${fmt(baseL)}
post_h = ${fmt(postH)}
swing = ${swing}
base = box(base_l, 36, 8, z0=0)
  | cut(cyl(3.2, 12, at=(-base_l/2+11, 10, -2)))
  | cut(cyl(3.2, 12, at=(-base_l/2+11, -10, -2)))
  | mat("base", color=(0.35, 0.38, 0.42), metallic=0.45, roughness=0.42)
post = cyl(7, post_h, segs=28, z0=8) | move(22, 0, gap)
  | mat("post", color=(0.78, 0.55, 0.22), metallic=0.72, roughness=0.28)
arm = box(36, 10, 8, z0=8) | move(22, 0, gap+post_h)
  | mat("arm", color=(0.62, 0.66, 0.72), metallic=0.8, roughness=0.26)
assert grounded(base), "основание на плоскости"
assert clearance(base, post) >= 2.0, "зазор стойки"
assert swing_clear(arm, base, origin=(22, 0, 8+gap), axis="z", deg=swing, steps=16), "поворот рычага"
`
    },
  },
]

export function presetById(id: PresetId): Preset {
  const preset = PRESETS.find((item) => item.id === id)
  if (!preset) {
    throw new Error(`неизвестный пресет ${id}`)
  }
  return preset
}

export function defaultCode(id: PresetId): string {
  const preset = presetById(id)
  return preset.build(preset.defaults)
}
