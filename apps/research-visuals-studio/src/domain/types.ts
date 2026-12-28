export const CANVAS_WIDTH = 960
export const CANVAS_HEIGHT = 640
export const PNG_WIDTH = 1920
export const PNG_HEIGHT = 1280

export type VisualFamily =
  | 'native-table'
  | 'svg-small-multiples'
  | 'hardware-cutaway'
  | 'architecture-flow'
  | 'skip-prose-only'

export type GroundId = 'editorial' | 'keynote'

export type AccentId = 'oxide' | 'navy' | 'copper' | 'forest'

export type SubtractionMode = 'before' | 'after'

export type LayerId = 'housing' | 'optics' | 'emitter' | 'dsp' | 'heatsink'

export type CalloutSide = 'left' | 'right'

export type Point = {
  x: number
  y: number
}

export type CutawayLayer = {
  id: LayerId
  label: string
  visible: boolean
}

export type Callout = {
  id: string
  label: string
  detail: string
  target: Point
  side: CalloutSide
}

export type CutawayDocument = {
  family: 'hardware-cutaway'
  slug: string
  title: string
  sources: string
  layers: CutawayLayer[]
  callouts: Callout[]
}

export type SeriesPoint = {
  id: string
  label: string
  value: number
}

export type MetricPanel = {
  id: string
  label: string
  unit: string
  higherIsBetter: boolean
  series: SeriesPoint[]
}

export type SmallMultiplesDocument = {
  family: 'svg-small-multiples'
  slug: string
  title: string
  sources: string
  focalSeriesId: string
  panels: MetricPanel[]
}

export type FlowNode = {
  id: string
  label: string
  metric: string
  x: number
  y: number
}

export type FlowEdge = {
  id: string
  from: string
  to: string
  label: string
}

export type FlowDocument = {
  family: 'architecture-flow'
  slug: string
  title: string
  sources: string
  nodes: FlowNode[]
  edges: FlowEdge[]
}

export type SpecRow = {
  id: string
  parameter: string
  value: string
  unit: string
  note: string
}

export type SpecTableDocument = {
  family: 'native-table'
  slug: string
  title: string
  sources: string
  rows: SpecRow[]
}

export type ProseDocument = {
  family: 'skip-prose-only'
  slug: string
  title: string
  sources: string
  body: string
}

export type VisualDocument =
  | CutawayDocument
  | SmallMultiplesDocument
  | FlowDocument
  | SpecTableDocument
  | ProseDocument

export type RenderOptions = {
  ground: GroundId
  accent: AccentId
  subtraction: SubtractionMode
}

export type RenderedVisual = {
  html: string
  svg: string
  slug: string
  family: VisualFamily
}

export type LaidOutCallout = Callout & {
  labelX: number
  labelY: number
  elbowX: number
  box: { x: number; y: number; w: number; h: number }
}

export type RouteResult = {
  family: VisualFamily
  reason: string
  scores: Record<VisualFamily, number>
}

export type AuditCheckId =
  | 'ground'
  | 'chrome'
  | 'accent'
  | 'tabular'
  | 'direct-labels'
  | 'heading'
  | 'axes'
  | 'leaders'
  | 'dedup'
  | 'self-contained'

export type AuditCheck = {
  id: AuditCheckId
  label: string
  pass: boolean
  detail: string
}

export type AuditReport = {
  score: number
  total: number
  checks: AuditCheck[]
}

export type AccentSwatch = {
  id: AccentId
  label: string
  hex: string
}

export const ACCENTS: AccentSwatch[] = [
  { id: 'oxide', label: 'Оксид', hex: '#B42318' },
  { id: 'navy', label: 'Тушь', hex: '#1F4E79' },
  { id: 'copper', label: 'Медь', hex: '#9A5B2F' },
  { id: 'forest', label: 'Хвоя', hex: '#1F6B4A' },
]

export const FAMILY_LABELS: Record<VisualFamily, string> = {
  'hardware-cutaway': 'Разрез устройства с выносками',
  'svg-small-multiples': 'Количественный график малых кратных',
  'architecture-flow': 'Архитектурная схема потока',
  'native-table': 'Нативная спецификационная таблица',
  'skip-prose-only': 'Только проза',
}
