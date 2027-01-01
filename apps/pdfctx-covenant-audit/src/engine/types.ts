export type BBox = [number, number, number, number]

export type BlockKind = 'heading' | 'paragraph' | 'table'
export type UnitKind = 'block' | 'table' | 'row'
export type DocSlug = 'facility' | 'statements' | 'capex' | string

export type CorpusDocument = {
  id: string
  slug: DocSlug
  title: string
  file: string
  pages: number
  pageWidth: number
  pageHeight: number
  tokens: number
  sha256?: string
}

export type CorpusSection = {
  id: string
  docId: string
  idx: number
  parentId: string | null
  level: number
  title: string
  page: number
  pageEnd: number
  tokens: number
}

export type CorpusBlock = {
  id: string
  docId: string
  idx: number
  sectionId: string | null
  kind: BlockKind
  page: number
  bbox: BBox
  text: string
  tokens: number
  header: string[] | null
  rows: string[][] | null
  caption: string
  leadIn: string
}

export type CorpusUnit = {
  id: string
  docId: string
  blockId: string
  kind: UnitKind
  text: string
  context: string
  page: number
  bbox: BBox
  rowIndex: number | null
  tokens: number
}

export type TableCell = {
  text: string
  bbox: BBox
  role: string
}

export type TableRow = {
  blockId: string
  rowIndex: number
  label: string
  values: string[]
  page: number
  bbox: BBox
  cells: TableCell[]
}

export type CorpusIndex = {
  version: number
  pdfctxVersion: string
  bboxUnits: string
  documents: CorpusDocument[]
  sections: CorpusSection[]
  blocks: CorpusBlock[]
  units: CorpusUnit[]
  rows: TableRow[]
  corpusTokens: number
}

export type Citation = {
  docId: string
  blockId: string
  unitId?: string
  page: number
  bbox: BBox
  text: string
  label?: string
}

export type SearchHit = {
  unitId: string
  blockId: string
  docId: string
  kind: UnitKind
  page: number
  bbox: BBox
  text: string
  context: string
  score: number
  sectionPath: string[]
}

export type CovenantStatus = 'pass' | 'breach' | 'watch'

export type CovenantInput = {
  name: string
  value: number | null
  raw: string
  citation: Citation | null
}

export type CovenantResult = {
  id: string
  title: string
  status: CovenantStatus
  actual: number | null
  threshold: number
  headroom: number | null
  comparator: 'lte' | 'gte'
  unit: string
  formula: string
  inputs: CovenantInput[]
}

export type PackedBlock = {
  blockId: string
  unitId?: string
  kind: string
  page: number
  bbox: BBox
  text: string
  citation: Citation
}

export type ContextPack = {
  query: string
  budgetTokens: number
  usedTokens: number
  dropped: number
  corpusTokens: number
  savedTokens: number
  sections: { docId: string; path: string[]; blocks: PackedBlock[] }[]
}

export type AuditEntry = {
  id: number
  ts: string
  tool: string
  args: Record<string, unknown>
  latencyMs: number
  pagesRead: number
  nodesRead: number
  tokens: number
  cumulativeTokens: number
}
