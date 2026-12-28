import type {
  CutawayDocument,
  FlowDocument,
  ProseDocument,
  SmallMultiplesDocument,
  SpecTableDocument,
  VisualDocument,
  VisualFamily,
} from '../domain/types.ts'

export const LIDAR_CUTAWAY: CutawayDocument = {
  family: 'hardware-cutaway',
  slug: 'hv-lidar-cutaway',
  title: 'Разрез твердотельного лидара HV-L1',
  sources: 'Сводная спецификация стенда HV-L1, редакция 4. Синтетические инженерные ряды.',
  layers: [
    { id: 'housing', label: 'Корпус', visible: true },
    { id: 'optics', label: 'Оптика', visible: true },
    { id: 'emitter', label: 'Излучатель', visible: true },
    { id: 'dsp', label: 'Плата DSP', visible: true },
    { id: 'heatsink', label: 'Теплоотвод', visible: true },
  ],
  callouts: [
    {
      id: 'window',
      label: 'Окно 905 нм',
      detail: 'Просветление, пропуск 96%',
      target: { x: 292, y: 248 },
      side: 'left',
    },
    {
      id: 'vcsel',
      label: 'Матрица VCSEL',
      detail: '32 канала, 120 А пик',
      target: { x: 368, y: 268 },
      side: 'left',
    },
    {
      id: 'apd',
      label: 'Линейка APD',
      detail: 'Квантовый выход 38%',
      target: { x: 372, y: 352 },
      side: 'left',
    },
    {
      id: 'dsp',
      label: 'Плата DSP',
      detail: 'TDC 8 нс, 2,1 Гвыб/с',
      target: { x: 498, y: 448 },
      side: 'right',
    },
    {
      id: 'heatsink',
      label: 'Теплоотвод',
      detail: 'Ребра 1,2 мм, 18 Вт',
      target: { x: 668, y: 318 },
      side: 'right',
    },
    {
      id: 'housing',
      label: 'Корпус IP67',
      detail: 'Алюминий 6061, 412 г',
      target: { x: 620, y: 168 },
      side: 'right',
    },
  ],
}

export const CELL_MULTIPLES: SmallMultiplesDocument = {
  family: 'svg-small-multiples',
  slug: 'cell-chemistry-multiples',
  title: 'LFP держит цикл, NMC-811 держит плотность',
  sources: 'Матрица химий ячеек стенда C-4. Синтетические инженерные ряды.',
  focalSeriesId: 'lfp',
  panels: [
    {
      id: 'energy',
      label: 'Удельная энергия',
      unit: 'Вт·ч/кг',
      higherIsBetter: true,
      series: [
        { id: 'lfp', label: 'LFP', value: 168 },
        { id: 'nmc', label: 'NMC-811', value: 248 },
        { id: 'lmfp', label: 'LMFP', value: 192 },
        { id: 'na', label: 'Na-ion', value: 142 },
      ],
    },
    {
      id: 'cycle',
      label: 'Ресурс до 80%',
      unit: 'циклов',
      higherIsBetter: true,
      series: [
        { id: 'lfp', label: 'LFP', value: 4200 },
        { id: 'nmc', label: 'NMC-811', value: 1600 },
        { id: 'lmfp', label: 'LMFP', value: 3100 },
        { id: 'na', label: 'Na-ion', value: 2600 },
      ],
    },
    {
      id: 'charge',
      label: 'Заряд 10–80%',
      unit: 'мин',
      higherIsBetter: false,
      series: [
        { id: 'lfp', label: 'LFP', value: 24 },
        { id: 'nmc', label: 'NMC-811', value: 18 },
        { id: 'lmfp', label: 'LMFP', value: 21 },
        { id: 'na', label: 'Na-ion', value: 16 },
      ],
    },
    {
      id: 'cost',
      label: 'Стоимость ячейки',
      unit: '$/кВт·ч',
      higherIsBetter: false,
      series: [
        { id: 'lfp', label: 'LFP', value: 78 },
        { id: 'nmc', label: 'NMC-811', value: 118 },
        { id: 'lmfp', label: 'LMFP', value: 94 },
        { id: 'na', label: 'Na-ion', value: 71 },
      ],
    },
  ],
}

export const PIPELINE_FLOW: FlowDocument = {
  family: 'architecture-flow',
  slug: 'lidar-dsp-pipeline',
  title: 'Кадр облака собирается за 1,4 мс после TDC',
  sources: 'Трассировка конвейера HV-L1 на стенде. Синтетические инженерные ряды.',
  nodes: [
    { id: 'photons', label: 'Фотоны 905 нм', metric: 'вход', x: 72, y: 268 },
    { id: 'apd', label: 'Приёмник APD', metric: '12 нс', x: 248, y: 268 },
    { id: 'tdc', label: 'TDC', metric: '8 нс', x: 424, y: 268 },
    { id: 'dsp', label: 'DSP', metric: '1,4 мс', x: 600, y: 268 },
    { id: 'cloud', label: 'Облако точек', metric: '2,1 Гвыб/с', x: 776, y: 268 },
    { id: 'imu', label: 'IMU 1 кГц', metric: 'слияние', x: 600, y: 448 },
  ],
  edges: [
    { id: 'e1', from: 'photons', to: 'apd', label: 'эхо' },
    { id: 'e2', from: 'apd', to: 'tdc', label: 'импульс' },
    { id: 'e3', from: 'tdc', to: 'dsp', label: 'гистограмма' },
    { id: 'e4', from: 'dsp', to: 'cloud', label: 'кадр' },
    { id: 'e5', from: 'imu', to: 'dsp', label: 'поза' },
  ],
}

export const LIDAR_TABLE: SpecTableDocument = {
  family: 'native-table',
  slug: 'hv-lidar-spec-matrix',
  title: 'Спецификация HV-L1 остаётся таблицей',
  sources: 'Паспорт стенда HV-L1, редакция 4. Синтетические инженерные ряды.',
  rows: [
    { id: 'range', parameter: 'Дальность 10% цели', value: '180', unit: 'м', note: 'Солнце 100 клк' },
    { id: 'fov', parameter: 'Поле зрения', value: '120 × 25', unit: 'град', note: 'Горизонт × вертикаль' },
    { id: 'rate', parameter: 'Точки в секунду', value: '1,8', unit: 'млн', note: 'Один возврат' },
    { id: 'wave', parameter: 'Длина волны', value: '905', unit: 'нм', note: 'Класс 1' },
    { id: 'power', parameter: 'Потребление', value: '14', unit: 'Вт', note: 'Типовой режим' },
    { id: 'mass', parameter: 'Масса', value: '412', unit: 'г', note: 'Без кронштейна' },
    { id: 'seal', parameter: 'Защита', value: 'IP67', unit: '', note: 'Разъём M12' },
  ],
}

export const PROSE_ONLY: ProseDocument = {
  family: 'skip-prose-only',
  slug: 'prose-only-brief',
  title: 'Этот бриф закрывается прозой',
  sources: 'Редакционная записка стенда.',
  body: 'Опишите одним абзацем, зачем лаборатория перешла на твердотельный излучатель. Числовых рядов и слоёв узла в записке нет.',
}

export const PRESET_BRIEFS: Record<VisualFamily, string> = {
  'hardware-cutaway':
    'Покажите разрез твердотельного лидара HV-L1: корпус, оптика, излучатель VCSEL, плата DSP и теплоотвод. Нужны выноски в полях и слои, которые можно снять.',
  'svg-small-multiples':
    'Сравните четыре химии ячеек LFP, NMC-811, LMFP и Na-ion по удельной энергии Вт·ч/кг, ресурсу циклов, заряду 10–80% в минутах и стоимости $/кВт·ч. Две оси запрещены.',
  'architecture-flow':
    'Нарисуйте архитектурную схему потока лидара: фотоны, APD, TDC, DSP, облако точек. На узлах и рёбрах укажите задержку 12 нс, 8 нс, 1,4 мс и пропуск 2,1 Гвыб/с.',
  'native-table':
    'Сведите спецификацию HV-L1 в таблицу: дальность, поле зрения, точки в секунду, длина волны, потребление, масса, защита IP67.',
  'skip-prose-only':
    'Только текст: объясните одним абзацем, зачем лаборатория сменила излучатель. График не нужен.',
}

export function presetFor(family: VisualFamily): VisualDocument {
  switch (family) {
    case 'hardware-cutaway':
      return structuredClone(LIDAR_CUTAWAY)
    case 'svg-small-multiples':
      return structuredClone(CELL_MULTIPLES)
    case 'architecture-flow':
      return structuredClone(PIPELINE_FLOW)
    case 'native-table':
      return structuredClone(LIDAR_TABLE)
    case 'skip-prose-only':
      return structuredClone(PROSE_ONLY)
    default: {
      const exhaustive: never = family
      return exhaustive
    }
  }
}
