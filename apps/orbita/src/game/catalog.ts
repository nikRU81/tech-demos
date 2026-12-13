import type { VehicleId } from './flight'

export const ids: VehicleId[] = ['falcon', 'soyuz', 'pslv', 'starship']
export const catalog = {
  starship: {
    name: 'Starship',
    place: 'Старбейз',
    country: 'США',
    site: 'starbase',
    mission: 'Starlink V3',
    task: '26 спутников и два захвата',
    pad: 'OLP-2',
    lat: 25.996,
    lon: -97.155,
    heading: (109 * Math.PI) / 180,
    year: 2026,
    story:
      'Игровая миссия по мотивам Flight 15. Верните Super Heavy на башню, выпустите 26 спутников Starlink V3 и поймайте корабль после 14 витков. Время на орбите ускорено. Обе ступени беспилотные.',
  },
  falcon: {
    name: 'Falcon 9',
    place: 'Мыс Канаверал',
    country: 'США',
    site: 'cape',
    mission: 'PACE',
    task: 'Исследование океана',
    pad: 'SLC-40',
    lat: 28.6,
    lon: -80.6,
    heading: 1.68,
    year: 2024,
    story:
      'Спутник PACE изучает цвет океана, облака и мельчайшие частицы в атмосфере. После разделения можно взять управление первой ступенью и посадить её на побережье.',
  },
  soyuz: {
    name: 'Союз-2.1а',
    place: 'Байконур',
    country: 'Казахстан',
    site: 'baikonur',
    mission: 'MetOp-A',
    task: 'Прогноз погоды',
    pad: '31/6',
    lat: 45.9,
    lon: 63.3,
    heading: 1.7,
    year: 2006,
    story:
      'Метеоспутник MetOp-A отправляется на полярную орбиту для наблюдения за атмосферой. Посмотрите снаружи, как четыре боковых блока расходятся крестом. Выведение разгонным блоком в игре сокращено.',
  },
  pslv: {
    name: 'PSLV-XL',
    place: 'Шрихарикота',
    country: 'Индия',
    site: 'shar',
    mission: 'AstroSat',
    task: 'Наблюдение за звёздами',
    pad: 'FLP',
    lat: 13.7,
    lon: 80.2,
    heading: 0.1,
    year: 2015,
    story:
      'Индийская обсерватория AstroSat наблюдает за звёздами и галактиками. Боковые ускорители отделятся автоматически. Проведите обсерваторию через все четыре ступени.',
  },
} as const

export const demo = {
  ...catalog.falcon,
  place: 'Мыс Канаверал',
  pad: 'LC-39A',
  mission: 'Crew Dragon',
  year: 2020,
  task: 'Пилотируемый полёт',
  heading: 0.9,
  story:
    'Полёт по мотивам Demo-2. Выведите Crew Dragon на орбиту и верните экипаж к побережью Флориды. Первая ступень отдельно садится на морскую платформу. Перелёт к МКС пропущен. Начать спуск можно сразу с орбиты.',
}

export type View = 'pilot' | 'chase' | 'ground' | 'map'
export const views: View[] = ['pilot', 'chase', 'ground', 'map']
export const viewNames: Record<View, string> = {
  pilot: 'Кабина',
  chase: 'Снаружи',
  ground: 'С земли',
  map: 'Орбита',
}
export function timecode(seconds: number) {
  const t = Math.abs(Math.floor(seconds))
  return (
    'T' +
    (seconds < 0 ? '−' : '+') +
    (t >= 3600 ? String(Math.floor(t / 3600)).padStart(2, '0') + ':' : '') +
    String(Math.floor(t / 60) % 60).padStart(2, '0') +
    ':' +
    String(t % 60).padStart(2, '0')
  )
}

export function height(altitude: number) {
  return altitude < 1
    ? [String(Math.round(altitude * 1000)), 'м']
    : [altitude.toFixed(altitude < 100 ? 1 : 0).replace('.', ','), 'км']
}
