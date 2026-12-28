export type PlanMode = 'baseline' | 'optimized'

export type DocKind = 'contract' | 'act' | 'addendum'

export type ClauseKind = 'none' | 'penalty' | 'discount' | 'warranty'

export type OperatorId =
  | 'split'
  | 'map'
  | 'code_filter'
  | 'unnest'
  | 'resolve'
  | 'reduce'

export type LineItem = {
  sku: string
  qty: number
  unit: string
  amount: number
  clause: string | null
  risk: ClauseKind
  fromAddendum: boolean
}

export type Extraction = {
  supplier: string
  contractNo: string
  date: string
  items: LineItem[]
}

export type SourceDoc = {
  id: string
  title: string
  kind: DocKind
  text: string
  extraction: Extraction
}

export type ResolveConfig = {
  threshold: number
  stripLegalForm: boolean
  normalizeHyphensQuotes: boolean
}

export type PipelineConfig = {
  plan: PlanMode
  resolve: ResolveConfig
  mapPrompt: string
}

export type MapRow = {
  docId: string
  title: string
  supplier: string
  contractNo: string
  date: string
  items: LineItem[]
  missedAddendum: boolean
}

export type UnnestRow = {
  rowId: string
  docId: string
  title: string
  supplier: string
  contractNo: string
  date: string
  sku: string
  qty: number
  unit: string
  amount: number
  clause: string | null
  risk: ClauseKind
  fromAddendum: boolean
}

export type ResolvedRow = UnnestRow & {
  supplierCanonical: string
  skuCanonical: string
}

export type Cluster = {
  canonical: string
  variants: string[]
  kind: 'supplier' | 'sku'
}

export type ReduceRow = {
  supplier: string
  totalSpend: number
  itemCount: number
  flaggedClauses: string[]
  summary: string
}

export type SplitRow = {
  docId: string
  title: string
  section: string
  chars: number
}

export type FilterDrop = {
  docId: string
  reason: string
}

export type PlanMetrics = {
  precision: number
  costPerThousand: number
  latencySec: number
  supplierRows: number
  missedItems: number
}

export type PipelineRun = {
  plan: PlanMode
  docs: SourceDoc[]
  split: SplitRow[]
  map: MapRow[]
  filtered: MapRow[]
  filterDrops: FilterDrop[]
  unnest: UnnestRow[]
  resolveRows: ResolvedRow[]
  supplierClusters: Cluster[]
  skuClusters: Cluster[]
  reduce: ReduceRow[]
  metrics: PlanMetrics
  deltaLabel: string
}

export const DEFAULT_RESOLVE: ResolveConfig = {
  threshold: 0.8,
  stripLegalForm: true,
  normalizeHyphensQuotes: true,
}

export const BASELINE_PROMPT = `Извлеки из документа поставщика, номер, дату и все позиции одним ответом.
Текст: {{ input.text }}
Верни JSON: контрагент, номер договора, дата, позиции[{номенклатура, сумма, оговорка}].`

export const OPTIMIZED_PROMPT = `По фрагменту документа {{ input.section }} извлеки только позиции поставки.
Для каждой позиции верни номенклатуру, количество, единицу, сумму и оговорку, если она есть.
Контрагента, номер и дату возьми из шапки фрагмента.`
