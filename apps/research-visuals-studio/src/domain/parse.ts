import type {
  Callout,
  CalloutSide,
  CutawayDocument,
  CutawayLayer,
  FlowDocument,
  FlowEdge,
  FlowNode,
  LayerId,
  MetricPanel,
  ProseDocument,
  SeriesPoint,
  SmallMultiplesDocument,
  SpecRow,
  SpecTableDocument,
  VisualDocument,
  VisualFamily,
} from './types.ts'

const FAMILIES: VisualFamily[] = [
  'native-table',
  'svg-small-multiples',
  'hardware-cutaway',
  'architecture-flow',
  'skip-prose-only',
]

const LAYERS: LayerId[] = ['housing', 'optics', 'emitter', 'dsp', 'heatsink']

export function parseEvidence(raw: string): VisualDocument {
  const parsed: unknown = JSON.parse(raw)
  if (!isRecord(parsed) || typeof parsed.family !== 'string' || !isFamily(parsed.family)) {
    throw new Error('JSON должен содержать поле family из списка семейств.')
  }
  switch (parsed.family) {
    case 'hardware-cutaway':
      return parseCutaway(parsed)
    case 'svg-small-multiples':
      return parseMultiples(parsed)
    case 'architecture-flow':
      return parseFlow(parsed)
    case 'native-table':
      return parseTable(parsed)
    case 'skip-prose-only':
      return parseProse(parsed)
    default: {
      const exhaustive: never = parsed.family
      return exhaustive
    }
  }
}

function parseCutaway(value: Record<string, unknown>): CutawayDocument {
  return {
    family: 'hardware-cutaway',
    slug: asString(value.slug, 'slug'),
    title: asString(value.title, 'title'),
    sources: asString(value.sources, 'sources'),
    layers: asArray(value.layers, 'layers').map(parseLayer),
    callouts: asArray(value.callouts, 'callouts').map(parseCallout),
  }
}

function parseLayer(value: unknown): CutawayLayer {
  if (!isRecord(value) || typeof value.id !== 'string' || !isLayer(value.id)) {
    throw new Error('Слой должен иметь id из списка корпуса, оптики, излучателя, DSP и теплоотвода.')
  }
  return {
    id: value.id,
    label: asString(value.label, 'label'),
    visible: Boolean(value.visible),
  }
}

function parseCallout(value: unknown): Callout {
  if (!isRecord(value) || !isRecord(value.target)) {
    throw new Error('Выноска должна содержать target.x и target.y.')
  }
  const side = value.side === 'right' ? 'right' : 'left'
  return {
    id: asString(value.id, 'id'),
    label: asString(value.label, 'label'),
    detail: asString(value.detail, 'detail'),
    target: { x: asNumber(value.target.x, 'target.x'), y: asNumber(value.target.y, 'target.y') },
    side: side as CalloutSide,
  }
}

function parseMultiples(value: Record<string, unknown>): SmallMultiplesDocument {
  return {
    family: 'svg-small-multiples',
    slug: asString(value.slug, 'slug'),
    title: asString(value.title, 'title'),
    sources: asString(value.sources, 'sources'),
    focalSeriesId: asString(value.focalSeriesId, 'focalSeriesId'),
    panels: asArray(value.panels, 'panels').map(parsePanel),
  }
}

function parsePanel(value: unknown): MetricPanel {
  if (!isRecord(value)) {
    throw new Error('Панель малых кратных должна быть объектом.')
  }
  return {
    id: asString(value.id, 'id'),
    label: asString(value.label, 'label'),
    unit: asString(value.unit, 'unit'),
    higherIsBetter: Boolean(value.higherIsBetter),
    series: asArray(value.series, 'series').map(parseSeries),
  }
}

function parseSeries(value: unknown): SeriesPoint {
  if (!isRecord(value)) {
    throw new Error('Ряд должен быть объектом.')
  }
  return {
    id: asString(value.id, 'id'),
    label: asString(value.label, 'label'),
    value: asNumber(value.value, 'value'),
  }
}

function parseFlow(value: Record<string, unknown>): FlowDocument {
  return {
    family: 'architecture-flow',
    slug: asString(value.slug, 'slug'),
    title: asString(value.title, 'title'),
    sources: asString(value.sources, 'sources'),
    nodes: asArray(value.nodes, 'nodes').map(parseNode),
    edges: asArray(value.edges, 'edges').map(parseEdge),
  }
}

function parseNode(value: unknown): FlowNode {
  if (!isRecord(value)) {
    throw new Error('Узел потока должен быть объектом.')
  }
  return {
    id: asString(value.id, 'id'),
    label: asString(value.label, 'label'),
    metric: asString(value.metric, 'metric'),
    x: asNumber(value.x, 'x'),
    y: asNumber(value.y, 'y'),
  }
}

function parseEdge(value: unknown): FlowEdge {
  if (!isRecord(value)) {
    throw new Error('Ребро потока должно быть объектом.')
  }
  return {
    id: asString(value.id, 'id'),
    from: asString(value.from, 'from'),
    to: asString(value.to, 'to'),
    label: asString(value.label, 'label'),
  }
}

function parseTable(value: Record<string, unknown>): SpecTableDocument {
  return {
    family: 'native-table',
    slug: asString(value.slug, 'slug'),
    title: asString(value.title, 'title'),
    sources: asString(value.sources, 'sources'),
    rows: asArray(value.rows, 'rows').map(parseRow),
  }
}

function parseRow(value: unknown): SpecRow {
  if (!isRecord(value)) {
    throw new Error('Строка таблицы должна быть объектом.')
  }
  return {
    id: asString(value.id, 'id'),
    parameter: asString(value.parameter, 'parameter'),
    value: asString(value.value, 'value'),
    unit: typeof value.unit === 'string' ? value.unit : '',
    note: typeof value.note === 'string' ? value.note : '',
  }
}

function parseProse(value: Record<string, unknown>): ProseDocument {
  return {
    family: 'skip-prose-only',
    slug: asString(value.slug, 'slug'),
    title: asString(value.title, 'title'),
    sources: asString(value.sources, 'sources'),
    body: asString(value.body, 'body'),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isFamily(value: string): value is VisualFamily {
  return FAMILIES.includes(value as VisualFamily)
}

function isLayer(value: string): value is LayerId {
  return LAYERS.includes(value as LayerId)
}

function asString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Поле ${field} должно быть непустой строкой.`)
  }
  return value
}

function asNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`Поле ${field} должно быть числом.`)
  }
  return value
}

function asArray(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error(`Поле ${field} должно быть массивом.`)
  }
  return value
}
